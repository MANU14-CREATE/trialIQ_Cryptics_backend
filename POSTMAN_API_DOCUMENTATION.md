# Postman API Documentation

## 📥 Import Collection

1. Open Postman
2. Click **Import** button
3. Select `Trial_IQ_Backend.postman_collection.json`
4. The collection will be imported with all endpoints ready to use

## 🔧 Setup Environment Variables

Create a Postman Environment with these variables:

- `base_url`: `http://localhost:4000` (or your server URL)
- `access_token`: (will be auto-populated after login)

## 📡 API Endpoints

### 1. Health Check

**GET** `/health`

Check if the server is running.

**Response:**
```json
{
  "success": true,
  "message": "Server is running",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

---

### 2. Register User

**POST** `/api/auth/register`

Register a new user account.

**Headers:**
```
Content-Type: application/json
```

**Body (JSON):**
```json
{
  "email": "newuser@example.com",
  "password": "password123",
  "role": "user"
}
```

**Note:** `role` is optional. Valid values: `"user"` or `"admin"`. Defaults to `"user"`.

**Success Response (201):**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "id": "uuid",
      "email": "newuser@example.com",
      "role": "user",
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z"
    }
  }
}
```

**Error Response (400):**
```json
{
  "success": false,
  "error": {
    "message": "Validation error",
    "details": [...]
  }
}
```

---

### 3. Login User

**POST** `/api/auth/login`

Login with email and password. Returns access token and sets refresh token in HTTP-only cookie.

**Headers:**
```
Content-Type: application/json
```

**Body (JSON):**
```json
{
  "email": "user@test.com",
  "password": "user123"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@test.com",
      "role": "user",
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Note:** The `refreshToken` is automatically set as an HTTP-only cookie. The access token should be saved for subsequent requests.

**Error Response (401):**
```json
{
  "success": false,
  "error": {
    "message": "Invalid email or password"
  }
}
```

---

### 4. Refresh Token

**POST** `/api/auth/refresh`

Refresh the access token using the refresh token from cookie.

**Headers:** None required (uses cookie)

**Note:** You must have logged in first to set the refresh token cookie.

**Success Response (200):**
```json
{
  "success": true,
  "message": "Token refreshed successfully",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Error Response (401):**
```json
{
  "success": false,
  "error": {
    "message": "Refresh token not provided"
  }
}
```

---

### 5. Logout User

**POST** `/api/auth/logout`

Logout user by clearing the refresh token cookie.

**Headers:** None required

**Success Response (200):**
```json
{
  "success": true,
  "message": "Logout successful"
}
```

---

### 6. Get Current User (Protected)

**GET** `/api/users/me`

Get information about the currently authenticated user.

**Headers:**
```
Authorization: Bearer <access_token>
```

**Success Response (200):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@test.com",
      "role": "user",
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z"
    }
  }
}
```

**Error Response (401):**
```json
{
  "success": false,
  "error": {
    "message": "Invalid or expired token"
  }
}
```

---

## 🧪 Test Users

Use these pre-seeded test users:

| Email | Password | Role |
|-------|----------|------|
| admin@test.com | admin123 | admin |
| user@test.com | user123 | user |
| john.doe@example.com | password123 | user |

---

## 🔄 Testing Workflow

1. **Health Check** - Verify server is running
2. **Register** - Create a new user (optional, test users already exist)
3. **Login** - Login with test credentials
   - Copy the `accessToken` from response
   - Set it in Postman environment variable `access_token`
4. **Get Current User** - Test protected route with access token
5. **Refresh Token** - Get new access token (requires login cookie)
6. **Logout** - Clear refresh token cookie

---

## ⚙️ Postman Tips

1. **Auto-save Token**: The collection includes test scripts that automatically save the access token to the environment variable after login.

2. **Cookie Management**: 
   - For refresh token endpoint, ensure cookies are enabled in Postman settings
   - Go to Settings → General → Enable "Automatically follow redirects" and "Send cookies"

3. **Environment Variables**:
   - Create a Postman Environment
   - Set `base_url` to your server URL
   - `access_token` will be auto-populated after login

4. **Rate Limiting**: 
   - Auth endpoints: 5 requests per 15 minutes
   - General API: 100 requests per 15 minutes
   - If you hit the limit, wait 15 minutes or restart the server

---

## 📝 Example Request Flow

### Register → Login → Get User Info

1. **Register**:
   ```json
   POST /api/auth/register
   {
     "email": "test@example.com",
     "password": "test123456"
   }
   ```

2. **Login** (copy accessToken):
   ```json
   POST /api/auth/login
   {
     "email": "test@example.com",
     "password": "test123456"
   }
   ```

3. **Get User Info** (use accessToken from step 2):
   ```
   GET /api/users/me
   Authorization: Bearer <accessToken>
   ```

---

## 🔒 Security Notes

- Access tokens expire after **15 minutes**
- Refresh tokens expire after **7 days**
- Refresh tokens are stored in HTTP-only cookies (secure)
- All passwords are hashed with Argon2
- Rate limiting is enabled on all endpoints
- CORS is configured for your frontend domain

