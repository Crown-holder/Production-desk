import { randomUUID } from "node:crypto";

import {
  DynamoDBClient,
  GetItemCommand,
  TransactWriteItemsCommand
} from "@aws-sdk/client-dynamodb";

import {
  S3Client
} from "@aws-sdk/client-s3";

import {
  createPresignedPost
} from "@aws-sdk/s3-presigned-post";

const dynamodb = new DynamoDBClient({});
const s3 = new S3Client({});

const TABLE_NAME =
  process.env.TABLE_NAME || "ProductionDesk";

const MEDIA_BUCKET =
  process.env.MEDIA_BUCKET || "production-desk-media";

const MAX_FILE_SIZE =
  10 * 1024 * 1024;

const UPLOAD_EXPIRATION_SECONDS = 300;
const COMPLETION_EXPIRATION_SECONDS = 3600;

const ALLOWED_CONTENT_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

const REFERENCE_TYPES = [
  "PORTRAIT",
  "PROFILE",
  "THREE_QUARTER",
  "FULL_BODY",
  "WARDROBE",
  "EXPRESSION",
  "GENERAL"
];

export const handler = async (event) => {
  try {
    const projectId =
      event.pathParameters?.projectId;

    const characterId =
      event.pathParameters?.characterId;

    // Validate required identifiers.

    if (
      ![projectId, characterId].every(
        value =>
          typeof value === "string" &&
          /^[A-Za-z0-9_-]{1,128}$/.test(value)
      )
    ) {
      return response(400, {
        message:
          "Valid Project ID and Character ID are required."
      });
    }

    // Parse request body.

    let body;

    try {
      body = typeof event.body === "string"
        ? JSON.parse(event.body)
        : event.body || {};

    } catch {
      return response(400, {
        message:
          "Request body must contain valid JSON."
      });
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return response(400, {
        message:
          "Request body must be a JSON object."
      });
    }

    const allowedFields = [
      "fileName",
      "contentType",
      "fileSize",
      "referenceType",
      "title",
      "description"
    ];

    const unexpectedFields =
      Object.keys(body).filter(
        field => !allowedFields.includes(field)
      );

    if (unexpectedFields.length > 0) {
      return response(400, {
        message:
          `Unsupported field: ${unexpectedFields[0]}`
      });
    }

    // Validate original filename.

    if (
      typeof body.fileName !== "string" ||
      !body.fileName.trim() ||
      body.fileName.length > 255 ||
      /[\/\\\x00-\x1F\x7F]/.test(body.fileName)
    ) {
      return response(400, {
        message:
          "A valid image filename is required."
      });
    }

    const fileName =
      body.fileName.trim();

    // Validate supported image format.

    if (
      typeof body.contentType !== "string"
    ) {
      return response(400, {
        message:
          "Image content type is required."
      });
    }

    const contentType =
      body.contentType.trim().toLowerCase();

    if (
      !Object.hasOwn(
        ALLOWED_CONTENT_TYPES,
        contentType
      )
    ) {
      return response(400, {
        message:
          "Only JPEG, PNG and WebP images are supported.",

        allowedContentTypes:
          Object.keys(ALLOWED_CONTENT_TYPES)
      });
    }

    const extension =
      ALLOWED_CONTENT_TYPES[contentType];

    // Validate declared image size.

    const fileSize =
      body.fileSize;

    if (
      !Number.isSafeInteger(fileSize) ||
      fileSize <= 0 ||
      fileSize > MAX_FILE_SIZE
    ) {
      return response(400, {
        message:
          "Image size must be between 1 byte and 10 MB.",

        maxFileSize:
          MAX_FILE_SIZE
      });
    }

    // Validate reference category.

    if (
      typeof body.referenceType !== "string"
    ) {
      return response(400, {
        message:
          "Reference type is required."
      });
    }

    const referenceType =
      body.referenceType.trim().toUpperCase();

    if (
      !REFERENCE_TYPES.includes(referenceType)
    ) {
      return response(400, {
        message:
          "Unsupported character reference type.",

        allowedReferenceTypes:
          REFERENCE_TYPES
      });
    }

    // Validate reference title.

    if (
      typeof body.title !== "string" ||
      !body.title.trim() ||
      body.title.trim().length > 150
    ) {
      return response(400, {
        message:
          "Reference title must contain between 1 and 150 characters."
      });
    }

    // Validate optional description.

    if (
      body.description !== undefined &&
      (
        typeof body.description !== "string" ||
        body.description.trim().length > 5000
      )
    ) {
      return response(400, {
        message:
          "Reference description cannot exceed 5000 characters."
      });
    }

    const partitionKey =
      `PROJECT#${projectId}`;

    const projectKey = {
      PK: { S: partitionKey },
      SK: { S: "METADATA" }
    };

    const characterKey = {
      PK: { S: partitionKey },

      SK: {
        S: `CHARACTER#${characterId}`
      }
    };

    // Retrieve project and character records.

    const [project, character] =
      await Promise.all([
        getRecord(projectKey),
        getRecord(characterKey)
      ]);

    if (!project) {
      return response(404, {
        message: "Project not found."
      });
    }

    if (!character) {
      return response(404, {
        message: "Character not found."
      });
    }

    // Validate character association.

    if (
      character.entityType?.S !== "CHARACTER" ||

      character.projectId?.S !== projectId ||

      character.characterId?.S !== characterId ||

      !character.updatedAt?.S
    ) {
      return response(409, {
        message:
          "Stored character information is invalid.",

        recoveryRequired: true
      });
    }

    if (character.status?.S !== "ACTIVE") {
      return response(409, {
        message:
          "Images can only be uploaded for active characters."
      });
    }

    // Generate unique upload identifiers.

    const uploadId =
      randomUUID();

    const referenceId =
      randomUUID();

    const now =
      Date.now();

    const timestamp =
      new Date(now).toISOString();

    const expiresAt =
      new Date(
        now +
        UPLOAD_EXPIRATION_SECONDS * 1000
      ).toISOString();

    // Retain upload metadata for 24 hours.
    // DynamoDB TTL must be enabled separately.

    const completionExpiresAt =
      new Date(
        now +
        COMPLETION_EXPIRATION_SECONDS * 1000
      ).toISOString();

    const ttl =
      Math.floor(now / 1000) + 86400;

    // Use a private staging location.
    // Never use the original filename as an S3 key.

    const stagingKey =
      `character-reference-uploads/` +
      `${projectId}/${characterId}/` +
      `${uploadId}.${extension}`;

    const finalStorageKey =
      `character-references/` +
      `${projectId}/${characterId}/` +
      `${referenceId}.${extension}`;

    // Generate restricted S3 upload permissions.

    const presignedPost =
      await createPresignedPost(s3, {
        Bucket: MEDIA_BUCKET,

        Key: stagingKey,

        Expires:
          UPLOAD_EXPIRATION_SECONDS,

        Fields: {
          "Content-Type":
            contentType,

          "x-amz-meta-upload-id":
            uploadId,

          "x-amz-meta-project-id":
            projectId,

          "x-amz-meta-character-id":
            characterId,

          "success_action_status":
            "201"
        },

        Conditions: [
          [
            "content-length-range",
            1,
            MAX_FILE_SIZE
          ],

          [
            "eq",
            "$Content-Type",
            contentType
          ],

          [
            "eq",
            "$x-amz-meta-upload-id",
            uploadId
          ],

          [
            "eq",
            "$x-amz-meta-project-id",
            projectId
          ],

          [
            "eq",
            "$x-amz-meta-character-id",
            characterId
          ],

          [
            "eq",
            "$success_action_status",
            "201"
          ]
        ]
      });

    // Construct pending upload record.

    const uploadRecord = {
      PK: {
        S: partitionKey
      },

      SK: {
        S:
          `CHARACTERUPLOAD#${characterId}` +
          `#${uploadId}`
      },

      entityType: {
        S: "CHARACTER_REFERENCE_UPLOAD"
      },

      uploadId: {
        S: uploadId
      },

      referenceId: {
        S: referenceId
      },

      projectId: {
        S: projectId
      },

      characterId: {
        S: characterId
      },

      characterName: {
        S: character.name?.S || ""
      },

      sourceType: {
        S: "UPLOADED_IMAGE"
      },

      referenceType: {
        S: referenceType
      },

      title: {
        S: body.title.trim()
      },

      description: {
        S: body.description?.trim() || ""
      },

      originalFileName: {
        S: fileName
      },

      contentType: {
        S: contentType
      },

      expectedFileSize: {
        N: String(fileSize)
      },

      imageBucket: {
        S: MEDIA_BUCKET
      },

      stagingKey: {
        S: stagingKey
      },

      finalStorageKey: {
        S: finalStorageKey
      },

      status: {
        S: "PENDING_UPLOAD"
      },

      expiresAt: {
        S: expiresAt
      },

      completionExpiresAt: {
        S: completionExpiresAt
      },

      ttl: {
        N: String(ttl)
      },

      createdAt: {
        S: timestamp
      },

      updatedAt: {
        S: timestamp
      }
    };

    // Atomically validate production records
    // and register the pending upload.

    await dynamodb.send(
      new TransactWriteItemsCommand({
        ClientRequestToken:
          uploadId,

        TransactItems: [
          {
            ConditionCheck: {
              TableName: TABLE_NAME,

              Key: projectKey,

              ConditionExpression:
                "attribute_exists(PK) AND " +
                "attribute_exists(SK)"
            }
          },

          {
            ConditionCheck: {
              TableName: TABLE_NAME,

              Key: characterKey,

              ConditionExpression:
                "#status = :active AND " +
                "#entityType = :characterType AND " +
                "projectId = :projectId AND " +
                "characterId = :characterId AND " +
                "#updatedAt = :updatedAt",

              ExpressionAttributeNames: {
                "#status": "status",
                "#entityType": "entityType",
                "#updatedAt": "updatedAt"
              },

              ExpressionAttributeValues: {
                ":active": {
                  S: "ACTIVE"
                },

                ":characterType": {
                  S: "CHARACTER"
                },

                ":projectId": {
                  S: projectId
                },

                ":characterId": {
                  S: characterId
                },

                ":updatedAt":
                  character.updatedAt
              }
            }
          },

          {
            Put: {
              TableName: TABLE_NAME,

              Item: uploadRecord,

              ConditionExpression:
                "attribute_not_exists(PK) AND " +
                "attribute_not_exists(SK)"
            }
          }
        ]
      })
    );

    // Return temporary upload authorization.

    return response(201, {
      message:
        "Character reference upload authorized successfully.",

      uploadId,
      referenceId,
      projectId,
      characterId,

      characterName:
        character.name?.S || "",

      sourceType:
        "UPLOADED_IMAGE",

      referenceType,

      status:
        "PENDING_UPLOAD",

      upload: {
        method: "POST",

        url:
          presignedPost.url,

        fields:
          presignedPost.fields,

        expiresAt,

        expiresInSeconds:
          UPLOAD_EXPIRATION_SECONDS,

        maxFileSize:
          MAX_FILE_SIZE,

        expectedFileSize:
          fileSize,

        contentType
      },

      storage: {
        bucket:
          MEDIA_BUCKET,

        stagingKey,

        finalStorageKey
      },

      verification: {
        projectVerified: true,

        characterVerified: true,

        uploadAuthorized: true,

        imageUploaded: false,

        imageContentVerified: false,

        referenceRegistered: false,

        eligibleForGeneration: false
      },

      completionExpiresAt,

      completionExpiresInSeconds:
        COMPLETION_EXPIRATION_SECONDS,

      nextAction:
        "UPLOAD_IMAGE_TO_S3"
    });

  } catch (error) {
    console.error(
      "Character upload authorization failed:",
      {
        name: error.name,
        message: error.message
      }
    );

    if (
      error.name ===
      "TransactionCanceledException"
    ) {
      return response(409, {
        message:
          "Production information changed or the upload transaction could not be completed. Refresh and try again."
      });
    }

    return response(500, {
      message:
        "Unable to authorize character reference upload."
    });
  }
};

// Retrieve DynamoDB record.

async function getRecord(key) {
  const result = await dynamodb.send(
    new GetItemCommand({
      TableName: TABLE_NAME,

      Key: key,

      ConsistentRead: true
    })
  );

  return result.Item || null;
}

// Standard Lambda response.

function response(statusCode, body) {
  return {
    statusCode,

    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    },

    body: JSON.stringify(body)
  };
}