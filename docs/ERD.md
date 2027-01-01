# WAD-18 Entity Relationship Diagram

~~~mermaid
erDiagram
  USER ||--o{ PROJECT : owns
  USER ||--o{ PROJECT_MEMBER : joins
  PROJECT ||--o{ PROJECT_MEMBER : has
  PROJECT ||--o{ TASK : contains
  USER o|--o{ TASK : assigned_to
  USER ||--o{ TASK : creates
  PROJECT ||--o{ LABEL : defines
  TASK ||--o{ TASK_LABEL : tagged
  LABEL ||--o{ TASK_LABEL : applied_to
  TASK ||--o{ COMMENT : has
  USER ||--o{ COMMENT : writes
  USER ||--o{ ACTIVITY_LOG : performs
  PROJECT ||--o{ ACTIVITY_LOG : records
  TASK ||--o{ ACTIVITY_LOG : tracks
  USER ||--o{ AUTH_SESSION : authenticates

  USER {
    int id PK
    string name
    string email UK
    string username UK
    string passwordHash
    string role
  }
  PROJECT {
    int id PK
    string name
    string description
    string status
    date start_date
    date end_date
    int owner_id FK
  }
  PROJECT_MEMBER {
    int project_id PK,FK
    int user_id PK,FK
    string role
  }
  TASK {
    int id PK
    int project_id FK
    string title
    string description
    string priority
    date due_date
    int assignee_id FK
    string status
    int created_by FK
    datetime created_at
    datetime updated_at
  }
  LABEL {
    int id PK
    int project_id FK
    string name
    string colour
  }
  TASK_LABEL {
    int task_id PK,FK
    int label_id PK,FK
  }
  COMMENT {
    int id PK
    int task_id FK
    int user_id FK
    string text
    datetime created_at
  }
  ACTIVITY_LOG {
    int id PK
    int project_id FK
    int task_id FK
    int user_id FK
    string field
    string old_value
    string new_value
    datetime created_at
  }
  AUTH_SESSION {
    string token_hash PK
    int user_id FK
    datetime expires_at
    datetime created_at
  }
~~~

The project membership and task-label tables implement the required many-to-many relationships. Project owner membership is inserted transactionally when a project is created. Task assignee membership is checked by the API before task creation or reassignment.
