# Trial IQ Backend - Authentication API

A production-ready Node.js 20+ authentication API with JWT-based authentication, refresh tokens, and secure password hashing using Argon2.

## 🧱 Tech Stack

- **Runtime**: Node.js 20+
- **Framework**: Express.js
- **ORM**: Prisma
- **Database**: PostgreSQL (Neon serverless or local)
- **Authentication**: JWT + Refresh Tokens
- **Password Hashing**: Argon2
- **Validation**: Zod
- **Security**: Helmet, CORS, Rate Limiting

## 📂 Project Structure

```
src/
├── config/
│   └── env.js              # Environment configuration
├── controllers/
│   ├── auth.controller.js  # Authentication endpoints
│   └── user.controller.js  # User endpoints
├── middleware/
│   ├── auth.middleware.js  # JWT authentication
│   ├── rateLimiter.js     # Rate limiting
│   └── errorHandler.js    # Global error handler
├── prisma/
│   └── schema.prisma      # Database schema
├── routes/
│   ├── auth.routes.js     # Auth routes
│   └── user.routes.js     # User routes
├── services/
│   └── auth.service.js    # Business logic
├── utils/
│   └── jwt.js             # JWT utilities
└── index.js               # Main server file
```

## 🚀 Getting Started

### Prerequisites

- Node.js 20+ installed
- PostgreSQL database (Neon or local)
- npm or yarn package manager

### Installation

1. **Clone the repository** (if applicable) or navigate to the project directory

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up environment variables**:
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` and configure:
   - `DATABASE_URL`: Your PostgreSQL connection string
     - For Neon: Get from https://neon.com/ dashboard
     - For local: `postgresql://user:password@localhost:5432/dbname`
   - `JWT_SECRET`: Generate with `openssl rand -base64 32`
   - `JWT_REFRESH_SECRET`: Generate with `openssl rand -base64 32`
   - `PORT`: Server port (default: 4000)
   - `CLIENT_URL`: Frontend URL for CORS
   - `NODE_ENV`: `development` or `production`

4. **Set up the database**:
   ```bash
   # Generate Prisma Client
   npm run prisma:generate
   
   # Run migrations (create tables)
   npm run prisma:migrate
   
   # Or push schema without migrations (development)
   npm run prisma:push
   ```

5. **Seed the database with permissions, roles, and test users** (optional):
   ```bash
   npm run seed
   ```
   
   This will create:
   - **11 curated permissions**: `manage_users`, `manage_roles`, `manage_permissions`, `manage_organizations`, `manage_sponsors`, `manage_sites`, `manage_patients`, `manage_providers`, `manage_trials`, `view_reports`, `manage_settings`
   - **5 system roles** with permission mappings:
     - `super-admin`: All permissions
     - `multi-site-management`: `manage_organizations`, `manage_sites`, `view_reports`, `manage_trials`
     - `sponsor`: `manage_trials`, `view_reports`
     - `site`: `manage_patients`, `manage_providers`, `view_reports`
     - `provider`: `manage_patients`, `view_reports`
   - **3 test users**:
     - `admin@test.com` / `admin123` (admin role)
     - `user@test.com` / `user123` (user role)
     - `john.doe@example.com` / `password123` (user role)

6. **Start the development server**:
   ```bash
   npm run dev
   ```

   The server will start on `http://localhost:4000` (or your configured PORT).

## 📡 API Endpoints

### Authentication Routes

- `POST /api/auth/register` - Register a new user
  ```json
  {
    "email": "user@example.com",
    "password": "securepassword123",
    "role": "user" // optional, defaults to "user"
  }
  ```

- `POST /api/auth/login` - Login user
  ```json
  {
    "email": "user@example.com",
    "password": "securepassword123"
  }
  ```
  Returns: `accessToken` in response, `refreshToken` in HTTP-only cookie

- `POST /api/auth/refresh` - Refresh access token
  - Uses `refreshToken` from HTTP-only cookie
  - Returns new `accessToken`

- `POST /api/auth/logout` - Logout user
  - Clears `refreshToken` cookie

### User Routes (Protected)

- `GET /api/users/me` - Get current authenticated user
  - Requires `Authorization: Bearer <accessToken>` header

### Permission Routes (Protected)

All permission routes require authentication via `Authorization: Bearer <accessToken>` header.

- `GET /api/permissions` - Get all permissions
  ```json
  {
    "success": true,
    "data": {
      "permissions": [
        {
          "id": "uuid",
          "name": "manage_users",
          "description": null,
          "createdAt": "2024-01-01T00:00:00.000Z",
          "updatedAt": "2024-01-01T00:00:00.000Z"
        }
      ]
    }
  }
  ```

- `GET /api/permissions/:id` - Get permission by ID

- `POST /api/permissions` - Create a new permission
  ```json
  {
    "name": "manage_users",
    "description": "Can manage users" // optional
  }
  ```

- `PUT /api/permissions/:id` - Update a permission
  ```json
  {
    "name": "manage_users", // optional
    "description": "Updated description" // optional
  }
  ```

- `DELETE /api/permissions/:id` - Delete a permission

### Role Routes (Protected)

All role routes require authentication via `Authorization: Bearer <accessToken>` header.

- `GET /api/roles` - Get all roles with their permissions
  ```json
  {
    "success": true,
    "data": {
      "roles": [
        {
          "id": "uuid",
          "name": "super-admin",
          "description": null,
          "permissions": [
            {
              "id": "uuid",
              "name": "manage_users",
              "description": null
            }
          ],
          "createdAt": "2024-01-01T00:00:00.000Z",
          "updatedAt": "2024-01-01T00:00:00.000Z"
        }
      ]
    }
  }
  ```

- `GET /api/roles/:id` - Get role by ID with permissions

- `POST /api/roles` - Create a new role
  ```json
  {
    "name": "custom-role",
    "description": "Custom role description", // optional
    "permissionIds": ["uuid1", "uuid2"] // optional, array of permission IDs
  }
  ```

- `PUT /api/roles/:id` - Update a role (name/description only)
  ```json
  {
    "name": "updated-role-name", // optional
    "description": "Updated description" // optional
  }
  ```

- `PUT /api/roles/:id/permissions` - Update role permissions
  ```json
  {
    "permissionIds": ["uuid1", "uuid2"] // array of permission IDs
  }
  ```

- `DELETE /api/roles/:id` - Delete a role

### Health Check

- `GET /health` - Server health check

## 🔐 Security Features

- **JWT Tokens**: 
  - Access token: 15 minutes validity
  - Refresh token: 7 days validity (HTTP-only cookie)
- **Password Hashing**: Argon2 (secure, memory-hard algorithm)
- **Rate Limiting**: 
  - General API: 100 requests per 15 minutes
  - Auth endpoints: 5 requests per 15 minutes
- **CORS**: Configured for your frontend domain
- **Helmet**: Security headers
- **Input Validation**: Zod schemas for all inputs
- **Error Handling**: Global error handler with proper status codes

## 🗄️ Database Setup

### Using Neon (Serverless Postgres)

1. Sign up at https://neon.com/
2. Create a new project
3. Copy the connection string from the dashboard
4. Paste it in your `.env` file as `DATABASE_URL`

### Using Local PostgreSQL

1. Install PostgreSQL locally
2. Create a database:
   ```sql
   CREATE DATABASE secure_api;
   ```
3. Update `.env`:
   ```
   DATABASE_URL=postgresql://username:password@localhost:5432/secure_api
   ```

## 🌱 Database Seeding

The project includes a seed script to populate the database with test users for development and testing.

### Run Seed Script

```bash
npm run seed
```

This will create the following test users (if they don't already exist):

- **Admin User**: `admin@test.com` / `admin123` (role: admin)
- **Regular User**: `user@test.com` / `user123` (role: user)
- **Regular User**: `john.doe@example.com` / `password123` (role: user)

### Seed Script Features

- Uses Argon2 to hash passwords securely
- Skips existing users (idempotent - safe to run multiple times)
- Provides clear console output showing created users

The seed script is located at `prisma/seed.js` and can be customized to add more test data as needed.

## 📝 Available Scripts

- `npm run dev` - Start development server with nodemon
- `npm run start` - Start production server
- `npm run prisma:generate` - Generate Prisma Client
- `npm run prisma:migrate` - Run database migrations
- `npm run prisma:push` - Push schema to database (dev)
- `npm run prisma:studio` - Open Prisma Studio (DB GUI)
- `npm run seed` - Seed database with test users

## 🔄 Switching from Neon to Local PostgreSQL

To switch from Neon to local PostgreSQL:

1. Update `DATABASE_URL` in `.env`:
   ```
   DATABASE_URL=postgresql://user:password@localhost:5432/dbname
   ```

2. Run migrations:
   ```bash
   npm run prisma:migrate
   ```

3. Restart the server

## 📦 Production Deployment

1. Set `NODE_ENV=production` in `.env`
2. Use strong, randomly generated secrets for `JWT_SECRET` and `JWT_REFRESH_SECRET`
3. Configure proper CORS `CLIENT_URL` for your production frontend
4. Use a process manager like PM2:
   ```bash
   npm install -g pm2
   pm2 start src/index.js --name trial-iq-api
   ```

## 🧪 Testing the API

### Using Postman (Recommended)

1. **Import Postman Collection**:
   - Open Postman
   - Click **Import**
   - Select `Trial_IQ_Backend.postman_collection.json`
   - All endpoints are pre-configured and ready to use

2. **Set up Environment Variables**:
   - Create a new environment in Postman
   - Add `base_url` = `http://localhost:4000`
   - `access_token` will be auto-populated after login

3. **Test Flow**:
   - Run "Health Check" to verify server is running
   - Run "Login User" with test credentials (see below)
   - Access token is automatically saved to environment
   - Run "Get Current User" to test protected routes
   - Run "Refresh Token" to get new access token
   - Run "Logout" to clear refresh token cookie

See `POSTMAN_API_DOCUMENTATION.md` for detailed Postman usage instructions.

### Test Users

After running `npm run seed`, you can use these test accounts:

| Email | Password | Role |
|-------|----------|------|
| `admin@test.com` | `admin123` | admin |
| `user@test.com` | `user123` | user |
| `john.doe@example.com` | `password123` | user |

### Using cURL (Alternative)

If you prefer command-line testing:

**Register User:**
```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

**Login:**
```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@test.com","password":"user123"}' \
  -c cookies.txt
```

**Get Current User (Protected):**
```bash
curl -X GET http://localhost:4000/api/users/me \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

**Refresh Token:**
```bash
curl -X POST http://localhost:4000/api/auth/refresh \
  -b cookies.txt
```

## 📦 Project Files

### Postman Collection

- `Trial_IQ_Backend.postman_collection.json` - Complete Postman collection with all API endpoints
- `POSTMAN_API_DOCUMENTATION.md` - Detailed Postman usage guide and API documentation

### Database Files

- `prisma/schema.prisma` - Prisma database schema
- `prisma/seed.js` - Database seeding script for test users

### Configuration

- `.env` - Environment variables (not in git, use `.env.example` as template)
- `.env.example` - Example environment variables file
- `.gitignore` - Git ignore rules

## 📚 Additional Resources

- [Prisma Documentation](https://www.prisma.io/docs)
- [Express.js Documentation](https://expressjs.com/)
- [JWT Best Practices](https://datatracker.ietf.org/doc/html/rfc8725)
- [Neon Documentation](https://neon.tech/docs)
- [Postman Documentation](https://learning.postman.com/docs/)

## 📄 License

ISC

