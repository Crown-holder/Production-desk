
# Production Desk — Data Model

## 1. Purpose

This document defines the core data entities used by Production Desk.

Production Desk is a production management application designed to help independent filmmakers and production teams organize projects, manage production activities, and store important production information.

The data model will guide our AWS backend and database implementation.

## 2. Core Entities

### Users

Represents an individual registered account.

| Field | Type | Description |
|---|---|---|
| userId | String | Unique user identifier |
| email | String | Account email address |
| firstName | String | User's first name |
| lastName | String | User's last name |
| createdAt | DateTime | Account creation timestamp |
| status | String | Account status |

Authentication will eventually be managed by Amazon Cognito.

### Projects

Represents a film, documentary, commercial, or other production.

| Field | Type | Description |
|---|---|---|
| projectId | String | Unique project identifier |
| ownerId | String | User who owns the project |
| title | String | Production title |
| projectType | String | Film, documentary, commercial, etc. |
| description | String | Project description |
| status | String | Development, pre-production, production, post-production, completed |
| startDate | Date | Planned production start |
| endDate | Date | Planned production end |
| createdAt | DateTime | Project creation timestamp |
| updatedAt | DateTime | Last update timestamp |

### Project Members

Connects users to projects and defines their permissions.

| Field | Type | Description |
|---|---|---|
| membershipId | String | Unique membership identifier |
| projectId | String | Associated project |
| userId | String | Associated user |
| role | String | Director, producer, cinematographer, crew, etc. |
| permissions | List | Authorized project actions |
| joinedAt | DateTime | Membership creation timestamp |

### Scenes

Represents an individual scene within a production.

| Field | Type | Description |
|---|---|---|
| sceneId | String | Unique scene identifier |
| projectId | String | Associated project |
| sceneNumber | Number | Scene number |
| heading | String | Scene heading |
| location | String | Scene location |
| timeOfDay | String | Day, night, dawn, dusk |
| description | String | Scene description |
| status | String | Planned, ready, shot, completed |

### Shots

Represents an individual camera setup within a scene.

| Field | Type | Description |
|---|---|---|
| shotId | String | Unique shot identifier |
| projectId | String | Associated project |
| sceneId | String | Associated scene |
| shotNumber | Number | Shot number |
| shotType | String | Wide, medium, close-up, etc. |
| cameraMovement | String | Static, dolly, handheld, etc. |
| lens | String | Lens information |
| description | String | Shot description |
| status | String | Planned, ready, completed |

### Schedule Events

Represents a production appointment or scheduled activity.

| Field | Type | Description |
|---|---|---|
| eventId | String | Unique event identifier |
| projectId | String | Associated project |
| title | String | Event title |
| eventType | String | Shoot day, rehearsal, meeting, etc. |
| startTime | DateTime | Event start |
| endTime | DateTime | Event end |
| location | String | Event location |
| description | String | Additional details |

### Production Notes

Stores project-related notes and updates.

| Field | Type | Description |
|---|---|---|
| noteId | String | Unique note identifier |
| projectId | String | Associated project |
| userId | String | Author of the note |
| title | String | Note title |
| content | String | Note content |
| createdAt | DateTime | Creation timestamp |
| updatedAt | DateTime | Last update timestamp |

### Assets

Represents files associated with a production.

| Field | Type | Description |
|---|---|---|
| assetId | String | Unique asset identifier |
| projectId | String | Associated project |
| uploadedBy | String | Uploading user |
| fileName | String | Original filename |
| fileType | String | File format |
| storageKey | String | Location of file in Amazon S3 |
| uploadedAt | DateTime | Upload timestamp |

## 3. Entity Relationships

- One user can own multiple projects.
- One project can have multiple members.
- One user can participate in multiple projects.
- One project can contain multiple scenes.
- One scene can contain multiple shots.
- One project can have multiple schedule events.
- One project can contain multiple production notes.
- One project can contain multiple assets.

## 4. Planned AWS Services

| Service | Responsibility |
|---|---|
| Amazon Cognito | User authentication |
| Amazon API Gateway | Backend API access |
| AWS Lambda | Application business logic |
| Amazon DynamoDB | Application data storage |
| Amazon S3 | Production file storage |
| Amazon CloudWatch | Logs and monitoring |

## 5. Architecture Considerations

- Every entity will have a unique identifier.
- Project data must be protected from unauthorized users.
- Project membership will determine access permissions.
- Files will be stored in S3 rather than directly inside DynamoDB.
- Database access will be designed around application query patterns.
- Timestamps will use a consistent UTC-based format.
- Data validation will be performed by the backend.

## 6. Future Enhancements

Potential future entities include:

- Production crew and cast
- Equipment inventory
- Call sheets
- Budget and expenses
- Shooting reports
- Production tasks
- Locations and permits
- Script versions

## 7. Database Access Patterns

The database must support the following operations.

### User Operations
1. Retrieve a user by their unique user ID.
2. Retrieve all projects owned by a user.
3. Retrieve all projects a user participates in.

### Project Operations
4. Retrieve a project by its project ID.
5. Retrieve all members of a project.
6. Create, update, and delete a project.

### Scene Operations
7. Retrieve all scenes belonging to a project.
8. Retrieve an individual scene.
9. Retrieve all shots belonging to a scene.

### Production Operations
10. Retrieve all schedule events for a project.
11. Retrieve production notes for a project.
12. Retrieve all assets associated with a project.

### Security Requirements
13. Users must only access projects they own or have permission to access.
14. Users must not retrieve another user's private project information without authorization.

## 8. DynamoDB Table Design

### Table Name
ProductionDesk

### Primary Keys

Partition Key: PK (String)

Sort Key: SK (String)

### Entity Key Patterns

| Entity | Partition Key | Sort Key |
|---|---|---|
| User | USER#userId | PROFILE |
| User Project Reference | USER#userId | PROJECT#projectId |
| Project | PROJECT#projectId | METADATA |
| Project Member | PROJECT#projectId | MEMBER#userId |
| Scene | PROJECT#projectId | SCENE#sceneId |
| Shot | SCENE#sceneId | SHOT#shotId |
| Schedule Event | PROJECT#projectId | EVENT#eventId |
| Production Note | PROJECT#projectId | NOTE#noteId |
| Asset | PROJECT#projectId | ASSET#assetId |

### Design Principles

- Use string identifiers with consistent prefixes.
- Store related project records under project partitions.
- Store shots under their scene partitions.
- Use user project references to retrieve projects owned by a user.
- Use DynamoDB Query operations rather than scanning the entire table whenever possible.
- Use transactions when multiple related records must be updated atomically.

## 9. Global Secondary Indexes (GSIs)

### GSI1 — User Project Lookup

Purpose:
Retrieve projects associated with a user.

Partition Key: GSI1PK

Sort Key: GSI1SK

Example:
GSI1PK = USER#U001
GSI1SK = PROJECT#P001

### GSI2 — Project Status Lookup

Purpose:
Retrieve projects by status.

Partition Key: GSI2PK

Sort Key: GSI2SK

Example:
GSI2PK = STATUS#PRODUCTION
GSI2SK = PROJECT#P001

### GSI3 — Asset Uploader Lookup

Purpose:
Retrieve assets uploaded by a particular user.

Partition Key: GSI3PK

Sort Key: GSI3SK

Example:
GSI3PK = USER#U001
GSI3SK = ASSET#A001

### Index Design Considerations

- Only create indexes that support actual application access patterns.
- GSI attributes must be populated on records that need to appear in the index.
- GSIs are updated asynchronously.
- GSIs consume additional storage and write capacity.
- Queries must use the appropriate index and key conditions.

## 10. DynamoDB Implementation Notes

### Verified Database Operations

The following operations have been successfully tested using the AWS Management Console:

1. Created the ProductionDesk DynamoDB table.
2. Inserted a project metadata record.
3. Retrieved a project using Query.
4. Inserted a scene record.
5. Retrieved project metadata and scenes using one partition query.
6. Inserted a shot record using a scene-specific partition key.

### Sample Test Records

Project:
- PK: PROJECT#P001
- SK: METADATA
- Title: Tomorrow

Scene:
- PK: PROJECT#P001
- SK: SCENE#S001
- Scene Number: 1

Shot:
- PK: SCENE#S001
- SK: SHOT#SH001
- Shot Number: 1

### Lessons Learned

- DynamoDB Query operations use partition keys.
- Sort keys allow related records to be organized.
- Single-table design supports multiple entity types.
- Application logic must enforce relationships and permissions.
- Query patterns should guide database design.

## 11. AWS Lambda Integration

### Lambda Function

Function name: ProductionDeskGetProject

Runtime: Node.js 22.x

Region: us-east-2

Execution role:
ProductionDeskLambdaExecutionRole

### Permissions

Custom IAM policy:
ProductionDeskLambdaDynamoDBRead

Allowed DynamoDB actions:
- dynamodb:GetItem
- dynamodb:Query

### Successful Test

Test event:
{
  "projectId": "P001"
}

Result:
- Status code: 200
- Project ID: P001
- Project title: Tomorrow
- Project type: Short Film
- Project status: Development

### Architecture

The Lambda function retrieves project
metadata from the ProductionDesk DynamoDB
table using the project's partition and
sort keys.

The function uses its IAM execution role
to authenticate with DynamoDB. No AWS
credentials are stored in application code.
