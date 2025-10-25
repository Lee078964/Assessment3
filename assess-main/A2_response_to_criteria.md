Assignment 2 - Cloud Services Exercises - Response to Criteria
================================================


Overview
------------------------------------------------

- **Name:** Elie Basimise Mwandu
- **Student number:** n12077623
- **Partner name (if applicable):** -
- **Application name:** ElieVid Converter
- **Two line description:** I built a video upload app. It stores video files in S3, video info in DynamoDB, and uses Cognito for authentication.
- **EC2 instance name or ID:**i-0d3e28edf8fcac7ee

------------------------------------------------

### Core - First data persistence service

- **AWS service name:**  S3
- **What data is being stored?:** Video files
- **Why is this service suited to this data?:** S3 is good for big files, scalable, and makes it cheap. It supports pre-signed URLs for controlled upload/download
- **Why is are the other services used not suitable for this data?:**DynamoDB is for small structured data, not big video files.
- **Bucket/instance/table name:**n12077623-videos
- **Video timestamp:**4:12
- **Relevant files:**
    -routes/videos.js

### Core - Second data persistence service

- **AWS service name:**  DynamoDB
- **What data is being stored?:** Metadata (videoId, owner, filename, createdAt, S3 key, contentType)
- **Why is this service suited to this data?:**DynamoDB is fast for storing and finding records by user and video id.
- **Why is are the other services used not suitable for this data?:**S3 cannot search or query metadata easily.
- **Bucket/instance/table name:**n12077623-videos
- **Video timestamp:**5:47
- **Relevant files:**
    -routes/videos.js

### Third data service

- **AWS service name:**
- **What data is being stored?:**
- **Why is this service suited to this data?:**
- **Why is are the other services used not suitable for this data?:**
- **Bucket/instance/table name:**
- **Video timestamp:**
- **Relevant files:**
    -

### S3 Pre-signed URLs

- **S3 Bucket names:**n12077623-videos
- **Video timestamp:**
- **Relevant files:**4:28
    -routes/videos.js

### In-memory cache

- **ElastiCache instance name:**
- **What data is being cached?:**
- **Why is this data likely to be accessed frequently?:**
- **Video timestamp:**
- **Relevant files:**
    -

### Core - Statelessness

- **What data is stored within your application that is not stored in cloud data services?:** None, everything is in S3, DynamoDB, Cognito, Parameter Store, Secrets Manager.
- **Why is this data not considered persistent state?:** App does not keep anything only in memory. If server restarts, data is safe in AWS.
- **How does your application ensure data consistency if the app suddenly stops?:** Because uploads and metadata writes go straight to S3 and DynamoDB. Nothing is lost if app stops.
- **Relevant files:**
    -index.js

### Graceful handling of persistent connections

- **Type of persistent connection and use:**
- **Method for handling lost connections:**
- **Relevant files:**
    -


### Core - Authentication with Cognito

- **User pool name:**n12077623-prac
- **How are authentication tokens handled by the client?:** After login, the backend returns Cognito tokens. These are used as Bearer tokens in headers.
- **Video timestamp:**1:20
- **Relevant files:**
    - routes/auth.js
    - middleware/auth.js

### Cognito multi-factor authentication

- **What factors are used for authentication:** Authenticator apps
- **Video timestamp:**7:41
- **Relevant files:**
    - routes/auth.js

### Cognito federated identities

- **Identity providers used:**
- **Video timestamp:**
- **Relevant files:**
    -

### Cognito groups

- **How are groups used to set permissions?:** Group "admin" users can delete videos. Can protect routes like /admin/dashboard using requireGroup.
- **Video timestamp:**3:29
- **Relevant files:**
    - middleware/auth.js
    - index.js

### Core - DNS with Route53

- **Subdomain**:  elievid.cab432.com
- **Video timestamp:**7:56

### Parameter store

- **Parameter names:** P_APP_BASE_URL, P_S3_BUCKET_VIDEOS, P_DDB_TABLE_VIDEOS
- **Video timestamp:**7:28
- **Relevant files:**
    -config/cloudConfig.js

### Secrets manager

- **Secrets names:** n12077623-demosecret
- **Video timestamp:**7:28
- **Relevant files:**
    -config/cloudConfig.js

### Infrastructure as code

- **Technology used:**
- **Services deployed:**
- **Video timestamp:**
- **Relevant files:**
    -

### Other (with prior approval only)

- **Description:**
- **Video timestamp:**
- **Relevant files:**
    -

### Other (with prior permission only)

- **Description:**
- **Video timestamp:**
- **Relevant files:**
    -