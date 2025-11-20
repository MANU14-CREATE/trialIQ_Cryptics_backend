# Trial IQ Backend

A production-ready Node.js 20+ backend API for Trial IQ management system with JWT-based authentication, role-based access control (RBAC), and comprehensive entity management (Organizations, Sponsors, Sites, Providers, Users, Roles, Modules).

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
│   └── env.js                    # Environment configuration
├── controllers/
│   ├── auth.controller.js        # Authentication endpoints
│   ├── user.controller.js        # User management endpoints
│   ├── role.controller.js        # Role management endpoints
│   ├── module.controller.js      # Module management endpoints
│   ├── organization.controller.js # Organization management endpoints
│   ├── sponsor.controller.js     # Sponsor management endpoints
│   ├── site.controller.js        # Site management endpoints
│   ├── provider.controller.js    # Provider management endpoints
│   ├── patient.controller.js     # Patient management endpoints
│   └── trial.controller.js       # Trial management endpoints
├── middleware/
│   ├── auth.middleware.js        # JWT authentication
│   ├── authorization.middleware.js # Role-based authorization
│   ├── rateLimiter.js           # Rate limiting
│   └── errorHandler.js          # Global error handler
├── routes/
│   ├── auth.routes.js           # Auth routes
│   ├── user.routes.js           # User routes
│   ├── role.routes.js           # Role routes
│   ├── module.routes.js         # Module routes
│   ├── organization.routes.js   # Organization routes
│   ├── sponsor.routes.js        # Sponsor routes
│   ├── site.routes.js           # Site routes
│   ├── provider.routes.js       # Provider routes
│   ├── patient.routes.js        # Patient routes
│   └── trial.routes.js          # Trial routes
├── services/
│   ├── auth.service.js          # Authentication business logic
│   ├── user.service.js          # User business logic (via auth.service)
│   ├── role.service.js          # Role business logic
│   ├── module.service.js        # Module business logic
│   ├── organization.service.js  # Organization business logic
│   ├── sponsor.service.js       # Sponsor business logic
│   ├── site.service.js          # Site business logic
│   ├── provider.service.js      # Provider business logic
│   ├── patient.service.js       # Patient business logic
│   └── trial.service.js         # Trial business logic
├── utils/
│   └── jwt.js                   # JWT utilities
└── index.js                     # Main server file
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
     - `super_admin`: All permissions
     - `multi-site-management`: `manage_organizations`, `manage_sites`, `view_reports`, `manage_trials`
     - `sponsor`: `manage_trials`, `view_reports`
     - `site`: `manage_patients`, `manage_providers`, `view_reports`
     - `provider`: `manage_patients`, `view_reports`   
   - **7 test users**:
     - `admin@test.com` / `admin123` (super_admin role)
     - `organization@test.com` / `org123` (organization_admin role)
     - `sponsor@test.com` / `sponsor123` (sponsor_admin role)
     - `site@test.com` / `site123` (site_manager role)
     - `provider@test.com` / `provider123` (provider role)
     - `user@test.com` / `user123` (user role)
     - `john.doe@example.com` / `password123` (user role)

6. **Start the development server**:
   ```bash
   npm run dev
   ```

   The server will start on `http://localhost:4000` (or your configured PORT).

## 📡 API Endpoints

All protected routes require authentication via `Authorization: Bearer <accessToken>` header.

### Authentication Routes (Public)

#### Register User
- `POST /api/auth/register` - Register a new user
  ```json
  {
    "email": "user@example.com",  // optional if phone provided
    "password": "securepassword123",
    "phone": "+1234567890"  // optional if email provided
  }
  ```
  **Note:** At least one of `email` or `phone` must be provided.

#### Login User
- `POST /api/auth/login` - Login user
  ```json
  {
    "identifier": "user@example.com",  // Can use identifier, email, or phone
    "password": "securepassword123"
  }
  ```
  **Alternative formats:**
  ```json
  {
    "email": "user@example.com",
    "password": "securepassword123"
  }
  ```
  ```json
  {
    "phone": "+1234567890",
    "password": "securepassword123"
  }
  ```
  **Returns:** `accessToken` in response, `refreshToken` in HTTP-only cookie

#### Refresh Token
- `POST /api/auth/refresh` - Refresh access token
  - Uses `refreshToken` from HTTP-only cookie
  - Returns new `accessToken`

#### Logout
- `POST /api/auth/logout` - Logout user
  - Clears `refreshToken` cookie

### User Routes (Protected)

**Business Rules:**
- **Role Assignment**: If you are `super_admin` or `app_manager`, you can assign any role; otherwise, you can only assign roles that you created
- You can only assign permissions for modules you have access to
- You cannot assign higher permissions than you currently hold
- You can only view/update/delete users whose roles were created by you
- System roles (`super_admin`, `app_manager`) can access all users and assign any roles/permissions

- `GET /api/users/me` - Get current authenticated user
  - **Permission:** None required (authenticated users only)

- `POST /api/users` - Create a new user with role and permissions
  - **Permission:** `users:create`
  ```json
  {
    "email": "newuser@example.com",  // optional (but at least email or phone required)
    "password": "securepassword123",  // required (min 6 characters)
    "phone": "+1234567890",  // optional (but at least email or phone required)
    "role_id": "uuid",  // required
    "permissions": [  // optional
      {
        "module_name": "Users",
        "can_view": true,
        "can_create": false,
        "can_edit": false,
        "can_update": false,  // maps to can_edit internally
        "can_delete": false
      }
    ]
  }
  ```

- `GET /api/users` - Get all users (filtered by role creator)
  - **Permission:** `users:view`
  - **Note:** Returns only users whose roles were created by you (unless you are `super_admin` or `app_manager`)

- `GET /api/users/:id` - Get user by ID
  - **Permission:** `users:view`
  - **Note:** Can only access users whose roles were created by you (unless you are `super_admin` or `app_manager`)

- `PUT /api/users/:id` - Update user
  - **Permission:** `users:edit`
  ```json
  {
    "email": "newemail@example.com",  // optional
    "phone": "+1234567890",  // optional
    "role_id": "uuid",  // optional
    "permissions": [  // optional
      {
        "module_name": "Users",
        "can_view": true,
        "can_create": true,
        "can_edit": true,
        "can_update": true,  // maps to can_edit internally
        "can_delete": false
      }
    ]
  }
  ```
  - **Note:** Can only update users whose roles were created by you (unless you are `super_admin` or `app_manager`)

- `DELETE /api/users/:id` - Delete user
  - **Permission:** `users:delete`
  - **Note:** Can only delete users whose roles were created by you (unless you are `super_admin` or `app_manager`)

### Module Routes (Protected)

- `GET /api/modules` - Get all modules
  - **Permission:** `modules:view` or `super_admin`

- `GET /api/modules/:id` - Get module by ID
  - **Permission:** `modules:view` or `super_admin`

- `POST /api/modules` - Create a new module
  - **Permission:** `modules:create` or `super_admin`
  ```json
  {
    "name": "module_name",
    "description": "Module description"  // optional
  }
  ```

- `PUT /api/modules/:id` - Update module
  - **Permission:** `modules:edit` or `super_admin`
  ```json
  {
    "name": "updated_name",  // optional
    "description": "Updated description"  // optional
  }
  ```

- `DELETE /api/modules/:id` - Delete module
  - **Permission:** `modules:delete` or `super_admin`

### Role Routes (Protected)

- `GET /api/roles` - Get all roles
  - **Query params:** `entity_type` (optional), `entity_id` (optional)
  - **Permission:** `roles:view`

- `GET /api/roles/:id` - Get role by ID with permissions
  - **Permission:** `roles:view`

- `POST /api/roles` - Create a new role
  - **Permission:** `roles:create`
  ```json
  {
    "name": "custom-role",
    "description": "Custom role description",  // optional
    "entity_type": "none",  // "none" | "organization" | "sponsor" | "site" | "provider"
    "entity_id": "uuid",  // optional, required if entity_type is not "none"
    "permissions": [  // optional
      {
        "module_id": "uuid",
        "can_view": true,
        "can_create": false,
        "can_edit": false,
        "can_delete": false
      }
    ]
  }
  ```

- `PUT /api/roles/:id` - Update role
  - **Permission:** `roles:edit`
  ```json
  {
    "name": "updated-role-name",  // optional
    "description": "Updated description",  // optional
    "entity_type": "organization",  // optional
    "entity_id": "uuid"  // optional
  }
  ```

- `PUT /api/roles/:id/permissions` - Update role permissions
  - **Permission:** `roles:edit`
  ```json
  {
    "permissions": [
      {
        "module_id": "uuid",
        "can_view": true,
        "can_create": true,
        "can_edit": true,
        "can_delete": false
      }
    ]
  }
  ```

- `DELETE /api/roles/:id` - Delete role
  - **Permission:** `roles:delete`

### Organization Routes (Protected)

- `GET /api/organizations` - Get all organizations
  - **Permission:** `organizations:view` or `super_admin`

- `GET /api/organizations/:id` - Get organization by ID
  - **Permission:** `organizations:view` or `super_admin`

- `POST /api/organizations` - Create a new organization
  - **Permission:** `organizations:create` or `super_admin`
  - **Note:** Creates a user with `organization_admin` role automatically
  ```json
  {
    "email": "org@example.com",
    "password": "password123",
    "phone": "+1234567890"  // optional
  }
  ```

- `DELETE /api/organizations/:id` - Delete organization
  - **Permission:** `organizations:delete` or `super_admin`

### Sponsor Routes (Protected)

- `GET /api/sponsors` - Get all sponsors
  - **Permission:** `sponsors:view` or `super_admin`

- `GET /api/sponsors/:id` - Get sponsor by ID
  - **Permission:** `sponsors:view` or `super_admin`

- `POST /api/sponsors` - Create a new sponsor
  - **Permission:** `sponsors:create` or `super_admin`
  - **Note:** Creates a user with `sponsor_admin` role automatically
  ```json
  {
    "email": "sponsor@example.com",
    "password": "password123",
    "phone": "+1234567890",  // optional
    "address": "123 Sponsor St", // optional
    "is_active": true // optional
  }
  ```

- `PATCH /api/sponsors/:id` - Update a sponsor
  - **Permission:** `sponsors:edit` or `super_admin`
  ```json
  {
    "address": "456 Updated Street",
    "is_active": false
  }
  ```

- `DELETE /api/sponsors/:id` - Delete sponsor
  - **Permission:** `sponsors:delete` or `super_admin`

#### Sponsor Documents

- `POST /api/sponsors/:sponsorId/documents` - Upload a document for a sponsor
  - **Permission:** `sponsors:edit` or `super_admin`

- `GET /api/sponsors/:sponsorId/documents` - Get all documents for a sponsor
    - **Permission:** `sponsors:view` or `super_admin`

- `GET /api/sponsors/:sponsorId/documents/:id` - Get a specific document by ID
    - **Permission:** `sponsors:view` or `super_admin`

- `PUT /api/sponsors/:sponsorId/documents/:id` - Update a document's details
    - **Permission:** `sponsors:edit` or `super_admin`

- `DELETE /api/sponsors/:sponsorId/documents/:id` - Delete a document
    - **Permission:** `sponsors:delete` or `super_admin`

### Site Routes (Protected)

- `GET /api/sites` - Get all sites
  - **Query params:** `organization_id` (optional)
  - **Permission:** `sites:view` or `super_admin`

- `GET /api/sites/:id` - Get site by ID
  - **Permission:** `sites:view` or `super_admin`

- `POST /api/sites` - Create a new site
  - **Permission:** `sites:create` or `super_admin`
  - **Note:** Creates a user with `site_manager` role automatically
  ```json
  {
    "email": "site@example.com",
    "password": "password123",
    "phone": "+1234567890",  // optional
    "organization_id": "uuid"  // optional
  }
  ```

- `PUT /api/sites/:id` - Update site
  - **Permission:** `sites:edit` or `super_admin`
  ```json
  {
    "email": "newemail@example.com",  // optional
    "phone": "+1234567890",  // optional
    "organization_id": "uuid"  // optional
  }
  ```

- `DELETE /api/sites/:id` - Delete site
  - **Permission:** `sites:delete` or `super_admin`

### Provider Routes (Protected)

- `GET /api/providers` - Get all providers
  - **Query params:** `site_id` (optional)
  - **Permission:** `providers:view` or `super_admin`

- `GET /api/providers/:id` - Get provider by ID
  - **Permission:** `providers:view` or `super_admin`

- `POST /api/providers` - Create a new provider
  - **Permission:** `providers:create` or `super_admin`
  - **Note:** Creates a user with `provider` role automatically
  ```json
  {
    "email": "provider@example.com",
    "password": "password123",
    "phone": "+1234567890",  // optional
    "site_id": "uuid",  // optional
    "speciality": "Cardiology", // optional
    "is_active": true // optional
  }
  ```

- `PUT /api/providers/:id` - Update provider
  - **Permission:** `providers:edit` or `super_admin`
  ```json
  {
    "email": "newemail@example.com",  // optional
    "phone": "+1234567890",  // optional
    "site_id": "uuid",  // optional
    "speciality": "Neurology", // optional
    "is_active": false // optional
  }
  ```

- `DELETE /api/providers/:id` - Delete provider
  - **Permission:** `providers:delete` or `super_admin`

### Patient Routes (Protected)

- `GET /api/patients` - Get all patients
  - **Permission:** `patients:view`

- `GET /api/patients/:id` - Get patient by ID
  - **Permission:** `patients:view`

- `POST /api/patients` - Create a new patient
  - **Permission:** `patients:create`

- `PUT /api/patients/:id` - Update patient
  - **Permission:** `patients:edit`

- `DELETE /api/patients/:id` - Delete patient
  - **Permission:** `patients:delete`

### Trial Routes (Protected)

- `GET /api/trials` - Get all trials
  - **Permission:** `trials:view`

- `GET /api/trials/:id` - Get trial by ID
  - **Permission:** `trials:view`

- `POST /api/trials` - Create a new trial
  - **Permission:** `trials:create`

- `PUT /api/trials/:id` - Update trial
  - **Permission:** `trials:edit`

- `DELETE /api/trials/:id` - Delete trial
  - **Permission:** `trials:delete`

- `POST /api/trials/:id/sponsors` - Assign sponsor to trial
    - **Permission:** `trials:edit`

- `POST /api/trials/:id/sites` - Assign site to trial
    - **Permission:** `trials:edit`

### Health Check

- `GET /health` - Server health check
  - **Public endpoint** - No authentication required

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
|--------------------------|-----------|--------------------|
| `admin@test.com` | `admin123` | super_admin |
| `organization@test.com` | `org123` | organization_admin |
| `sponsor@test.com` | `sponsor123` | sponsor_admin |
| `site@test.com` | `site123` | site_manager |
| `provider@test.com` | `provider123` | provider |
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
# Using email
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@test.com","password":"user123"}' \
  -c cookies.txt

# Using phone
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"+1234567890","password":"user123"}' \
  -c cookies.txt

# Using identifier
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"identifier":"user@test.com","password":"user123"}' \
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
