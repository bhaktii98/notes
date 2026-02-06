# NOTES BACKEND API

# DRIVE LINK FOR VIDEO AND ZIP FILE: https://drive.google.com/drive/folders/1HOriFoddeY9i4fgAijIEabyiMMwqiCKY?usp=sharing



This is a backend API for managing user notes. It provides functionalities for user authentication, creating, reading, updating, and deleting notes.

## Code Structure

*   **`src/`**: Contains all the main application logic.
    *   **`config/`**: Configuration files (e.g., `swagger.ts` for API documentation).
    *   **`database/`**: Handles database interactions (using SQLite, `notes.db`).
    *   **`middleware/`**: Express middleware for authentication, authorization, logging, and input validation.
    *   **`routes/`**: Defines API endpoints for authentication, health checks, notes management, and user management.
    *   **`types/`**: TypeScript type definitions.
    *   **`index.ts`**: The application's entry point, setting up the Express server, middleware, and routes.
*   **`scripts/`**: Utility scripts (e.g., `view-db.js` for database inspection).
*   **`env.example`**: Template for environment variables.
*   **`package.json`**: Project dependencies and scripts.
*   **`notes.db`**: The SQLite database file.
*   **`tsconfig.json`**: TypeScript compiler configuration.

## How to Run

1.  **Clone the repository:**
    ```bash
    git clone [<repository_url>](https://github.com/bhaktii98/notes.git)
    cd notes_backend
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Create a `.env` file:**
    Copy the `env.example` file and rename it to `.env`. Update the `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET` with long, random strings.

    ```bash
    cp env.example .env
    ```

    Example `.env` content:
    ```
    PORT=3000
    ACCESS_TOKEN_SECRET=your_access_token_secret_here
    ACCESS_TOKEN_EXPIRES_IN=15m
    REFRESH_TOKEN_SECRET=your_refresh_token_secret_here
    REFRESH_TOKEN_EXPIRES_IN=7d
    ```

4.  **Run the application in development mode:**
    ```bash
    npm run dev
    ```
    The API will be running on `http://localhost:3000` (or the port specified in your `.env` file). You can access the API documentation (Swagger UI) at `http://localhost:3000/api-docs/#`.

5.  **Build and run in production mode:**
    ```bash
    npm run build
    npm start
    ```

## Example API Requests

You can use tools like Postman, Insomnia, or `curl` to send these requests.

Throughout these examples, assume the API is running locally on `http://localhost:3000`.

### 1. User Registration

**Endpoint:** `POST /auth/register`
**Description:** Creates a new user account.
**Request Body:**
```json
{
    "username": "testuser",
    "password": "password123"
}
```
**Response:** `201 Created`

### 2. User Login

**Endpoint:** `POST /auth/login`
**Description:** Logs in an existing user and returns access and refresh tokens.
**Request Body:**
```json
{
    "username": "testuser",
    "password": "password123"
}
```
**Response:** `200 OK`
```json
{
    "accessToken": "eyJ...",
    "refreshToken": "eyJ..."
}
```

### 3. Get All Notes (Requires Authentication)

**Endpoint:** `GET /notes`
**Description:** Retrieves all notes for the authenticated user.
**Headers:**
`Authorization: Bearer <your_access_token>`
**Response:** `200 OK`
```json
[
    {
        "id": 1,
        "title": "My first note",
        "content": "This is the content of my first note.",
        "userId": 1,
        "createdAt": "2026-02-06T12:00:00.000Z",
        "updatedAt": "2026-02-06T12:00:00.000Z"
    }
]
```

### 4. Create a Note (Requires Authentication)

**Endpoint:** `POST /notes`
**Description:** Creates a new note for the authenticated user.
**Headers:**
`Authorization: Bearer <your_access_token>`
**Request Body:**
```json
{
    "title": "New Note Title",
    "content": "This is the content of my new note."
}
```
**Response:** `201 Created`
```json
{
    "id": 2,
    "title": "New Note Title",
    "content": "This is the content of my new note.",
    "userId": 1,
    "createdAt": "2026-02-06T12:05:00.000Z",
    "updatedAt": "2026-02-06T12:05:00.000Z"
}
```

### 5. Update a Note (Requires Authentication)

**Endpoint:** `PUT /notes/:id`
**Description:** Updates an existing note by its ID.
**Headers:**
`Authorization: Bearer <your_access_token>`
**Path Parameter:** `id` (e.g., `2` for the note created above)
**Request Body:**
```json
{
    "title": "Updated Note Title",
    "content": "This is the updated content of my note."
}
```
**Response:** `200 OK`

### 6. Delete a Note (Requires Authentication)

**Endpoint:** `DELETE /notes/:id`
**Description:** Deletes a note by its ID.
**Headers:**
`Authorization: Bearer <your_access_token>`
**Path Parameter:** `id` (e.g., `2`)
**Response:** `204 No Content`

### 7. Get a Specific User (Requires Authentication)

**Endpoint:** `GET /users/:id`
**Description:** Retrieves a specific user's information by ID. (Note: Depending on implementation, this might be restricted to admin users or the user themselves.)
**Headers:**
`Authorization: Bearer <your_access_token>`
**Path Parameter:** `id` (e.g., `1` for the registered user)
**Response:** `200 OK`
```json
{
    "id": 1,
    "username": "testuser",
    "createdAt": "2026-02-06T12:00:00.000Z",
    "updatedAt": "2026-02-06T12:00:00.000Z"
}
```

