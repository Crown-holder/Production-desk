import { createHash } from "node:crypto";

import {
  DynamoDBClient,
  GetItemCommand,
  TransactWriteItemsCommand
} from "@aws-sdk/client-dynamodb";

import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand
} from "@aws-sdk/client-s3";

import sharp from "sharp";

const dynamodb = new DynamoDBClient({});
const s3 = new S3Client({});

const TABLE_NAME =
  process.env.TABLE_NAME || "ProductionDesk";

const MEDIA_BUCKET =
  process.env.MEDIA_BUCKET || "production-desk-media";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const MIN_DIMENSION = 256;
const MAX_DIMENSION = 8192;
const MAX_PIXELS = 40000000;

const FORMATS = {
  "image/jpeg": {
    format: "jpeg",
    extension: "jpg"
  },
  "image/png": {
    format: "png",
    extension: "png"
  },
  "image/webp": {
    format: "webp",
    extension: "webp"
  }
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

    const uploadId =
      event.pathParameters?.uploadId;

    // Validate identifiers.

    if (
      ![projectId, characterId, uploadId].every(
        value =>
          typeof value === "string" &&
          /^[A-Za-z0-9_-]{1,128}$/.test(value)
      )
    ) {
      return response(400, {
        message:
          "Valid Project ID, Character ID and Upload ID are required."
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

    const uploadKey = {
      PK: { S: partitionKey },
      SK: {
        S:
          `CHARACTERUPLOAD#${characterId}` +
          `#${uploadId}`
      }
    };

    // Retrieve production records.

    const [project, character, upload] =
      await Promise.all([
        getRecord(projectKey),
        getRecord(characterKey),
        getRecord(uploadKey)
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

    if (!upload) {
      return response(404, {
        message: "Character upload not found."
      });
    }

    // Validate character association.

    if (
      character.entityType?.S !== "CHARACTER" ||
      character.projectId?.S !== projectId ||
      character.characterId?.S !== characterId
    ) {
      return response(409, {
        message:
          "Stored character information is invalid."
      });
    }

    // Validate upload association.

    if (
      upload.entityType?.S !==
        "CHARACTER_REFERENCE_UPLOAD" ||

      upload.projectId?.S !== projectId ||

      upload.characterId?.S !== characterId ||

      upload.uploadId?.S !== uploadId ||

      upload.sourceType?.S !== "UPLOADED_IMAGE"
    ) {
      return response(409, {
        message:
          "Stored upload association is invalid."
      });
    }

    const referenceId =
      upload.referenceId?.S;

    if (
      typeof referenceId !== "string" ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(referenceId)
    ) {
      return response(409, {
        message:
          "Stored reference identifier is invalid."
      });
    }

    const referenceKey = {
      PK: { S: partitionKey },

      SK: {
        S:
          `CHARACTERREF#${characterId}` +
          `#${referenceId}`
      }
    };

    // Handle previously completed requests.

    if (upload.status?.S === "COMPLETED") {
      const existing =
        await getRecord(referenceKey);

      if (
        !existing ||
        existing.entityType?.S !==
          "CHARACTER_VISUAL_REFERENCE" ||
        existing.projectId?.S !== projectId ||
        existing.characterId?.S !== characterId ||
        existing.referenceId?.S !== referenceId ||
        existing.sourceUploadId?.S !== uploadId
      ) {
        return response(409, {
          message:
            "Completed upload reference could not be verified.",

          recoveryRequired: true
        });
      }

      return response(200, {
        message:
          "Character reference upload is already completed.",

        updated: false,

        uploadId,
        referenceId,

        status: "COMPLETED",

        reference: formatRecord(existing)
      });
    }

    if (character.status?.S !== "ACTIVE") {
      return response(409, {
        message:
          "Uploads can only be completed for active characters."
      });
    }

    if (upload.status?.S !== "PENDING_UPLOAD") {
      return response(409, {
        message:
          "Upload is not awaiting completion."
      });
    }

    const expiresAt =
      Date.parse(upload.completionExpiresAt?.S || "");

    if (
      !Number.isFinite(expiresAt) ||
      Date.now() >= expiresAt
    ) {
      return response(410, {
        message:
          "Image registration deadline has expired. Please upload the image again."
      });
    }

    // Validate stored upload configuration.

    const contentType =
      upload.contentType?.S;

    const formatInfo =
      Object.hasOwn(FORMATS, contentType)
        ? FORMATS[contentType]
        : null;

    const expectedFileSize =
      Number(upload.expectedFileSize?.N);

    const referenceType =
      upload.referenceType?.S;

    const stagingKey =
      upload.stagingKey?.S;

    const finalStorageKey =
      upload.finalStorageKey?.S;

    if (
      !formatInfo ||

      !Number.isSafeInteger(expectedFileSize) ||

      expectedFileSize <= 0 ||

      expectedFileSize > MAX_FILE_SIZE ||

      !REFERENCE_TYPES.includes(referenceType) ||

      upload.imageBucket?.S !== MEDIA_BUCKET ||

      !character.updatedAt?.S ||

      !upload.updatedAt?.S ||

      !upload.title?.S
    ) {
      return response(409, {
        message:
          "Stored upload configuration is invalid."
      });
    }

    const expectedStagingKey =
      `character-reference-uploads/` +
      `${projectId}/${characterId}/` +
      `${uploadId}.${formatInfo.extension}`;

    const expectedFinalKey =
      `character-references/` +
      `${projectId}/${characterId}/` +
      `${referenceId}.${formatInfo.extension}`;

    if (
      stagingKey !== expectedStagingKey ||
      finalStorageKey !== expectedFinalKey
    ) {
      return response(409, {
        message:
          "Stored upload storage keys are invalid."
      });
    }

    // Retrieve the staged image.

    let object;

    try {
      object = await s3.send(
        new GetObjectCommand({
          Bucket: MEDIA_BUCKET,
          Key: stagingKey
        })
      );

    } catch (error) {
      if (
        error.name === "NoSuchKey" ||
        error.$metadata?.httpStatusCode === 404
      ) {
        return response(409, {
          message:
            "The reference image has not been uploaded.",

          status: "PENDING_UPLOAD"
        });
      }

      throw error;
    }

    // Validate actual object size.

    if (
      !Number.isSafeInteger(object.ContentLength) ||

      object.ContentLength <= 0 ||

      object.ContentLength > MAX_FILE_SIZE ||

      object.ContentLength !== expectedFileSize
    ) {
      object.Body?.destroy?.();

      return response(422, {
        message:
          "Uploaded image size does not match the authorized file size."
      });
    }

    // Validate uploaded metadata.

    const metadata =
      object.Metadata || {};

    if (
      object.ContentType !== contentType ||

      metadata["upload-id"] !== uploadId ||

      metadata["project-id"] !== projectId ||

      metadata["character-id"] !== characterId
    ) {
      object.Body?.destroy?.();

      return response(422, {
        message:
          "Uploaded image metadata does not match its authorization."
      });
    }

    // Read the actual uploaded bytes.

    const originalBytes = Buffer.from(
      await object.Body.transformToByteArray()
    );

    if (
      originalBytes.length !== expectedFileSize ||
      originalBytes.length > MAX_FILE_SIZE
    ) {
      return response(422, {
        message:
          "Uploaded image byte count is invalid."
      });
    }

    // Decode and validate actual image contents.

    let processedImage;
    let imageInfo;

    try {
      const image = sharp(originalBytes, {
        failOn: "warning",
        limitInputPixels: MAX_PIXELS
      });

      const imageMetadata =
        await image.metadata();

      if (
        imageMetadata.format !==
          formatInfo.format
      ) {
        return response(422, {
          message:
            "Actual image format does not match the declared content type."
        });
      }

      if (
        !imageMetadata.width ||
        !imageMetadata.height ||

        imageMetadata.width < MIN_DIMENSION ||

        imageMetadata.height < MIN_DIMENSION ||

        imageMetadata.width > MAX_DIMENSION ||

        imageMetadata.height > MAX_DIMENSION ||

        imageMetadata.width *
          imageMetadata.height > MAX_PIXELS
      ) {
        return response(422, {
          message:
            "Image dimensions exceed supported limits."
        });
      }

      if ((imageMetadata.pages || 1) > 1) {
        return response(422, {
          message:
            "Animated images are not supported."
        });
      }

      // Normalize orientation and remove
      // embedded metadata by re-encoding.

      const pipeline = image.rotate();

      if (formatInfo.format === "jpeg") {
        pipeline.jpeg({
          quality: 92
        });

      } else if (formatInfo.format === "png") {
        pipeline.png({
          compressionLevel: 6
        });

      } else {
        pipeline.webp({
          quality: 92
        });
      }

      const processed =
        await pipeline.toBuffer({
          resolveWithObject: true
        });

      processedImage =
        processed.data;

      imageInfo =
        processed.info;

    } catch (error) {
      console.error(
        "Image validation failed:",
        error.message
      );

      return response(422, {
        message:
          "The uploaded file could not be decoded as a valid supported image."
      });
    }

    if (
      !processedImage.length ||
      processedImage.length > MAX_FILE_SIZE
    ) {
      return response(422, {
        message:
          "Processed image exceeds the supported file size."
      });
    }

    // Calculate a content fingerprint.

    const imageHash =
      createHash("sha256")
        .update(processedImage)
        .digest("hex");

    // Store only the validated image bytes.
    // Prevent overwriting an existing final object.

    try {
      await s3.send(
        new PutObjectCommand({
          Bucket: MEDIA_BUCKET,

          Key: finalStorageKey,

          Body: processedImage,

          ContentType: contentType,

          IfNoneMatch: "*",

          Metadata: {
            "upload-id": uploadId,
            "project-id": projectId,
            "character-id": characterId,
            "reference-id": referenceId,
            "sha256": imageHash
          }
        })
      );

    } catch (error) {
      if (
        error.$metadata?.httpStatusCode !== 412
      ) {
        throw error;
      }

      // A previous attempt may have stored
      // the image before completing registration.

      const existingObject =
        await s3.send(
          new GetObjectCommand({
            Bucket: MEDIA_BUCKET,
            Key: finalStorageKey
          })
        );

      if (
        existingObject.ContentLength !==
          processedImage.length ||

        existingObject.Metadata?.["upload-id"] !==
          uploadId ||

        existingObject.Metadata?.["reference-id"] !==
          referenceId
      ) {
        existingObject.Body?.destroy?.();

        return response(409, {
          message:
            "Existing permanent image does not match this upload.",

          recoveryRequired: true
        });
      }

      const existingBytes = Buffer.from(
        await existingObject.Body.transformToByteArray()
      );

      const existingHash =
        createHash("sha256")
          .update(existingBytes)
          .digest("hex");

      if (existingHash !== imageHash) {
        return response(409, {
          message:
            "Existing permanent image content does not match this upload.",

          recoveryRequired: true
        });
      }
    }

    const timestamp =
      new Date().toISOString();

    // Construct permanent reference record.

    const reference = {
      referenceId,
      projectId,
      characterId,

      characterName:
        character.name?.S || "",

      sourceType:
        "UPLOADED_IMAGE",

      referenceType,

      title:
        upload.title.S,

      description:
        upload.description?.S || "",

      sourceUploadId:
        uploadId,

      sourceJobId: "",
      sourceSceneId: "",
      sourceShotId: "",

      originalFileName:
        upload.originalFileName?.S || "",

      imageBucket:
        MEDIA_BUCKET,

      imageStorageKey:
        finalStorageKey,

      imageSize:
        `${imageInfo.width}x${imageInfo.height}`,

      contentType,

      imageHash,

      aiProvider: "",
      aiModel: "",

      status: "ACTIVE",

      createdAt: timestamp,
      updatedAt: timestamp
    };

    const referenceItem = {
      ...referenceKey,

      entityType: {
        S: "CHARACTER_VISUAL_REFERENCE"
      },

      ...Object.fromEntries(
        Object.entries(reference).map(
          ([key, value]) => [
            key,
            { S: value }
          ]
        )
      ),

      imageWidth: {
        N: String(imageInfo.width)
      },

      imageHeight: {
        N: String(imageInfo.height)
      },

      imageBytes: {
        N: String(processedImage.length)
      }
    };

    // Prevent duplicate uploaded images
    // within the same character and category.

    const uniqueKey = {
      PK: { S: partitionKey },

      SK: {
        S:
          `CHARACTERREFUPLOADUNIQUE#${characterId}` +
          `#${imageHash}#${referenceType}`
      }
    };

    const uniqueItem = {
      ...uniqueKey,

      entityType: {
        S: "CHARACTER_UPLOAD_REFERENCE_UNIQUE"
      },

      referenceId: {
        S: referenceId
      },

      characterId: {
        S: characterId
      },

      imageHash: {
        S: imageHash
      },

      referenceType: {
        S: referenceType
      },

      createdAt: {
        S: timestamp
      }
    };

    // Register the permanent reference and
    // complete the upload atomically.

    await dynamodb.send(
      new TransactWriteItemsCommand({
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
            Update: {
              TableName: TABLE_NAME,
              Key: uploadKey,

              UpdateExpression:
                "SET #status = :completed, " +
                "#updatedAt = :now, " +
                "completedAt = :now, " +
                "imageHash = :hash, " +
                "imageBytes = :bytes " +
                "REMOVE #ttl",

              ConditionExpression:
                "#status = :pending AND " +
                "#updatedAt = :previousUpdatedAt AND " +
                "referenceId = :referenceId AND " +
                "completionExpiresAt > :now",

              ExpressionAttributeNames: {
                "#status": "status",
                "#updatedAt": "updatedAt",
                "#ttl": "ttl"
              },

              ExpressionAttributeValues: {
                ":completed": {
                  S: "COMPLETED"
                },

                ":pending": {
                  S: "PENDING_UPLOAD"
                },

                ":now": {
                  S: timestamp
                },

                ":previousUpdatedAt":
                  upload.updatedAt,

                ":referenceId": {
                  S: referenceId
                },

                ":hash": {
                  S: imageHash
                },

                ":bytes": {
                  N: String(processedImage.length)
                }
              }
            }
          },

          {
            Put: {
              TableName: TABLE_NAME,
              Item: referenceItem,

              ConditionExpression:
                "attribute_not_exists(PK) AND " +
                "attribute_not_exists(SK)"
            }
          },

          {
            Put: {
              TableName: TABLE_NAME,
              Item: uniqueItem,

              ConditionExpression:
                "attribute_not_exists(PK) AND " +
                "attribute_not_exists(SK)"
            }
          }
        ]
      })
    );

    return response(201, {
      message:
        "Character reference upload completed successfully.",

      updated: true,

      uploadId,
      referenceId,
      projectId,
      characterId,

      status: "COMPLETED",

      reference: {
        ...reference,

        imageWidth:
          imageInfo.width,

        imageHeight:
          imageInfo.height,

        imageBytes:
          processedImage.length,

        isPrimary: false
      },

      verification: {
        projectVerified: true,
        characterVerified: true,
        uploadMetadataVerified: true,
        imageUploaded: true,
        imageContentVerified: true,
        imageDecoded: true,
        embeddedMetadataRemoved: true,
        permanentImageStored: true,
        referenceRegistered: true
      },

      eligibility: {
        characterActive: true,
        referenceActive: true,
        eligibleForGeneration: false,
        requiresGenerationIntegration: true
      },

      cleanup: {
        stagingImageRetained: true,
        lifecycleCleanupRequired: true
      }
    });

  } catch (error) {
    console.error(
      "Character upload completion failed:",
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
          "Upload registration could not be completed. Refresh and retry.",

        recoveryRequired: true
      });
    }

    return response(500, {
      message:
        "Unable to complete character reference upload."
    });
  }
};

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

function formatRecord(record) {
  const result = {};

  for (const [key, value] of Object.entries(record)) {
    if (
      ["PK", "SK", "entityType"].includes(key)
    ) {
      continue;
    }

    if (value.S !== undefined) {
      result[key] = value.S;

    } else if (value.N !== undefined) {
      result[key] = Number(value.N);

    } else if (value.BOOL !== undefined) {
      result[key] = value.BOOL;
    }
  }

  return result;
}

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