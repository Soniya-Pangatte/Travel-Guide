const errorResponse = {
  description: 'Error payload',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string' },
          errors: { type: 'array', items: { type: 'object' } },
        },
      },
    },
  },
};

const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'RoveIndia AI API',
    version: '1.0.0',
    description:
      'REST API for RoveIndia AI — India destination discovery, geospatial nearby search, route planning, OpenWeatherMap forecasting, gpt-4o-mini grounded travel planning, community reviews/photos, notifications, and admin RBAC.',
  },
  servers: [{ url: '/', description: 'Current server host' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    responses: {
      BadRequest: { ...errorResponse, description: 'Validation or invalid input error (400)' },
      Unauthorized: { ...errorResponse, description: 'Authentication required or invalid token (401)' },
      Forbidden: { ...errorResponse, description: 'Insufficient role or ownership permissions (403)' },
      NotFound: { ...errorResponse, description: 'Resource not found (404)' },
      Conflict: { ...errorResponse, description: 'Duplicate resource conflict (409)' },
      TooLarge: { ...errorResponse, description: 'Payload exceeds limit (413)' },
      RateLimited: { ...errorResponse, description: 'Rate limit or quota exceeded (429)' },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'API health, database, cache, and queue status',
        responses: {
          200: { description: 'Service status JSON' },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new traveler account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 6, maxLength: 72 },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Account created with JWT access + HttpOnly refresh cookie' },
          400: { $ref: '#/components/responses/BadRequest' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Sign in with email & password',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Authenticated user + tokens' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate refresh token and issue new access token',
        responses: { 200: { description: 'Rotated session tokens' }, 401: { $ref: '#/components/responses/Unauthorized' } },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke refresh token and clear session cookie',
        responses: { 200: { description: 'Signed out' } },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Get authenticated user profile',
        responses: { 200: { description: 'Current user' }, 401: { $ref: '#/components/responses/Unauthorized' } },
      },
    },
    '/api/auth/profile': {
      patch: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Update user name, bio, phone, avatar, or travel preferences',
        responses: { 200: { description: 'Updated profile' }, 400: { $ref: '#/components/responses/BadRequest' } },
      },
    },
    '/api/states': {
      get: {
        tags: ['Discovery'],
        summary: 'List Indian states with optional region, featured, and search filters (cached)',
        parameters: [
          { name: 'region', in: 'query', schema: { type: 'string' } },
          { name: 'featured', in: 'query', schema: { type: 'boolean' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'State list' } },
      },
    },
    '/api/states/{slug}': {
      get: {
        tags: ['Discovery'],
        summary: 'Get state details and attractions by slug (cached)',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'State and places' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/places': {
      get: {
        tags: ['Discovery'],
        summary: 'Search and paginate tourist attractions (public cache)',
        parameters: [
          { name: 'state', in: 'query', schema: { type: 'string' } },
          { name: 'type', in: 'query', schema: { type: 'string' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'featured', in: 'query', schema: { type: 'boolean' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { 200: { description: 'Paginated places' } },
      },
    },
    '/api/places/facets': {
      get: { tags: ['Discovery'], summary: 'Distinct place categories (cached)', responses: { 200: { description: 'Place types' } } },
    },
    '/api/places/nearby': {
      get: {
        tags: ['Geospatial'],
        summary: 'Find nearby attractions via MongoDB 2dsphere $geoNear',
        parameters: [
          { name: 'lat', in: 'query', required: true, schema: { type: 'number' } },
          { name: 'lng', in: 'query', required: true, schema: { type: 'number' } },
          { name: 'radius', in: 'query', schema: { type: 'number', default: 30 } },
          { name: 'type', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Nearby places with distanceKm' }, 400: { $ref: '#/components/responses/BadRequest' } },
      },
    },
    '/api/places/{id}': {
      get: {
        tags: ['Discovery'],
        summary: 'Get place details with verified media and provider metadata',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Place details' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/places/{id}/photos': {
      get: {
        tags: ['Discovery'],
        summary: 'Resolve destination-specific photographs and attribution',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Normalized media array' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/destinations/search': {
      get: {
        tags: ['Discovery'],
        summary: 'Unified catalog + live Google Places / OpenTripMap destination search',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'state', in: 'query', schema: { type: 'string' } },
          { name: 'city', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Matched catalog and live provider destinations' } },
      },
    },
    '/api/destinations/{id}/photos': {
      get: {
        tags: ['Discovery'],
        summary: 'Resolve verified destination photos by DB ID or external provider ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Verified media and attributions' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/destinations/providers/status': {
      get: {
        tags: ['Discovery'],
        summary: 'List non-secret configuration status of travel data providers',
        responses: { 200: { description: 'Provider availability flags' } },
      },
    },
    '/api/hotels': {
      get: {
        tags: ['Hotels'],
        summary: 'Filter & paginate hotels',
        responses: { 200: { description: 'Paginated hotels' } },
      },
    },
    '/api/hotels/facets': {
      get: { tags: ['Hotels'], summary: 'Distinct hotel categories and amenities', responses: { 200: { description: 'Hotel facets' } } },
    },
    '/api/hotels/nearby': {
      get: {
        tags: ['Geospatial'],
        summary: 'Find nearby hotels via MongoDB 2dsphere $geoNear',
        parameters: [
          { name: 'lat', in: 'query', required: true, schema: { type: 'number' } },
          { name: 'lng', in: 'query', required: true, schema: { type: 'number' } },
          { name: 'radius', in: 'query', schema: { type: 'number', default: 30 } },
        ],
        responses: { 200: { description: 'Nearby hotels with distanceKm' }, 400: { $ref: '#/components/responses/BadRequest' } },
      },
    },
    '/api/hotels/{id}': {
      get: {
        tags: ['Hotels'],
        summary: 'Get hotel details with property media and provenance',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Hotel details' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/hotels/{id}/photos': {
      get: {
        tags: ['Hotels'],
        summary: 'Resolve property-specific hotel photographs',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Property media or honest unavailable state' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/hotels/{id}/availability': {
      get: {
        tags: ['Hotels'],
        summary: 'Query Amadeus live hotel offers when configured',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Amadeus offer status or honest unavailable notice' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/guides': {
      get: { tags: ['Guides'], summary: 'List verified local guides', responses: { 200: { description: 'Guides' } } },
    },
    '/api/guides/me': {
      get: {
        tags: ['Guides'],
        security: [{ bearerAuth: [] }],
        summary: 'Get current user guide application/profile',
        responses: { 200: { description: 'Guide application' } },
      },
      patch: {
        tags: ['Guides'],
        security: [{ bearerAuth: [] }],
        summary: 'Update own guide profile',
        responses: { 200: { description: 'Updated guide' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/guides/register': {
      post: {
        tags: ['Guides'],
        security: [{ bearerAuth: [] }],
        summary: 'Submit local guide verification application',
        responses: { 201: { description: 'Application submitted (pending)' }, 409: { $ref: '#/components/responses/Conflict' } },
      },
    },
    '/api/ai/itinerary': {
      post: {
        tags: ['AI Planner'],
        security: [{ bearerAuth: [] }],
        summary: 'Generate DB-grounded personalized itinerary via gpt-4o-mini (rate limited)',
        responses: {
          200: { description: 'Grounded itinerary + budgetAnalysis' },
          401: { $ref: '#/components/responses/Unauthorized' },
          429: { $ref: '#/components/responses/RateLimited' },
        },
      },
    },
    '/api/ai/itinerary/async': {
      post: {
        tags: ['AI Planner'],
        security: [{ bearerAuth: [] }],
        summary: 'Queue long-running AI itinerary generation (BullMQ with inline fallback)',
        responses: { 202: { description: 'Queued job handle' }, 401: { $ref: '#/components/responses/Unauthorized' } },
      },
    },
    '/api/ai/jobs/{jobId}': {
      get: {
        tags: ['AI Planner'],
        security: [{ bearerAuth: [] }],
        summary: 'Check async AI itinerary job state & result',
        parameters: [{ name: 'jobId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Job status' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/ai/regenerate-day': {
      post: {
        tags: ['AI Planner'],
        security: [{ bearerAuth: [] }],
        summary: 'Regenerate one day of a saved trip and recalculate budget',
        responses: { 200: { description: 'Updated trip' } },
      },
    },
    '/api/ai/chat': {
      post: {
        tags: ['AI Planner'],
        security: [{ bearerAuth: [] }],
        summary: 'Context-aware travel assistant chat grounded in MongoDB',
        responses: { 200: { description: 'Assistant reply + groundedReferences' } },
      },
    },
    '/api/ai/budget': {
      post: { tags: ['AI Planner'], summary: 'Estimate and optimize trip budget breakdown', responses: { 200: { description: 'Budget breakdown' } } },
    },
    '/api/ai/usage': {
      get: { tags: ['AI Planner'], summary: 'Get AI token & cost telemetry summary', responses: { 200: { description: 'Usage stats' } } },
    },
    '/api/trips': {
      get: { tags: ['Trips'], security: [{ bearerAuth: [] }], summary: 'List user trips', responses: { 200: { description: 'User trips' } } },
      post: { tags: ['Trips'], security: [{ bearerAuth: [] }], summary: 'Create itinerary trip', responses: { 201: { description: 'Trip created' } } },
    },
    '/api/trips/shared/{slug}': {
      get: {
        tags: ['Trips'],
        summary: 'View public read-only shared itinerary',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Shared itinerary' }, 404: { $ref: '#/components/responses/NotFound' } },
      },
    },
    '/api/trips/{id}': {
      get: { tags: ['Trips'], security: [{ bearerAuth: [] }], summary: 'Get owned trip', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Trip' } } },
      patch: { tags: ['Trips'], security: [{ bearerAuth: [] }], summary: 'Update trip schedule/status + recalculate budget', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated trip' } } },
      delete: { tags: ['Trips'], security: [{ bearerAuth: [] }], summary: 'Delete trip', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Deleted' } } },
    },
    '/api/trips/{id}/duplicate': {
      post: { tags: ['Trips'], security: [{ bearerAuth: [] }], summary: 'Duplicate owned trip', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 201: { description: 'Duplicated trip' } } },
    },
    '/api/trips/{id}/share': {
      post: { tags: ['Trips'], security: [{ bearerAuth: [] }], summary: 'Enable/toggle public trip share link', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Share state' } } },
      delete: { tags: ['Trips'], security: [{ bearerAuth: [] }], summary: 'Revoke public share link', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Share revoked' } } },
    },
    '/api/saved': {
      get: { tags: ['Saved'], security: [{ bearerAuth: [] }], summary: 'Get saved places, hotels, and guides', responses: { 200: { description: 'Saved items' } } },
    },
    '/api/saved/{type}/{id}': {
      put: { tags: ['Saved'], security: [{ bearerAuth: [] }], summary: 'Save item', parameters: [{ name: 'type', in: 'path', required: true, schema: { type: 'string', enum: ['places', 'hotels', 'guides'] } }, { name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Saved' } } },
      delete: { tags: ['Saved'], security: [{ bearerAuth: [] }], summary: 'Unsave item', parameters: [{ name: 'type', in: 'path', required: true, schema: { type: 'string', enum: ['places', 'hotels', 'guides'] } }, { name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Removed' } } },
    },
    '/api/weather': {
      get: {
        tags: ['Geospatial'],
        summary: 'Current conditions & 5-day forecast via OpenWeatherMap (20-min cached)',
        parameters: [{ name: 'city', in: 'query', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Weather payload' }, 400: { $ref: '#/components/responses/BadRequest' } },
      },
    },
    '/api/routes/plan': {
      post: {
        tags: ['Geospatial'],
        summary: 'Plan route polyline & estimated distance/duration (OSRM + Haversine fallback)',
        responses: { 200: { description: 'Route estimate' }, 400: { $ref: '#/components/responses/BadRequest' } },
      },
    },
    '/api/reviews': {
      get: { tags: ['Community'], summary: 'List paginated reviews and rating summary', responses: { 200: { description: 'Reviews' } } },
      post: { tags: ['Community'], security: [{ bearerAuth: [] }], summary: 'Submit destination review', responses: { 201: { description: 'Review created' }, 409: { $ref: '#/components/responses/Conflict' } } },
    },
    '/api/reviews/{id}/report': {
      post: { tags: ['Community'], security: [{ bearerAuth: [] }], summary: 'Report review for admin inspection', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Reported' } } },
    },
    '/api/uploads/photo': {
      post: {
        tags: ['Community'],
        security: [{ bearerAuth: [] }],
        summary: 'Upload verified JPEG/PNG/WebP photo (magic bytes + 2 MB max)',
        responses: { 201: { description: 'Uploaded' }, 400: { $ref: '#/components/responses/BadRequest' }, 413: { $ref: '#/components/responses/TooLarge' }, 429: { $ref: '#/components/responses/RateLimited' } },
      },
    },
    '/api/notifications': {
      get: { tags: ['Notifications'], security: [{ bearerAuth: [] }], summary: 'List user notifications & unread count', responses: { 200: { description: 'Notifications' } } },
    },
    '/api/admin/overview': {
      get: { tags: ['Admin RBAC'], security: [{ bearerAuth: [] }], summary: 'Admin MongoDB aggregated overview stats & recent activity', responses: { 200: { description: 'Stats' }, 403: { $ref: '#/components/responses/Forbidden' } } },
    },
    '/api/admin/places': {
      get: { tags: ['Admin RBAC'], security: [{ bearerAuth: [] }], summary: 'Admin destination list', responses: { 200: { description: 'Places' }, 403: { $ref: '#/components/responses/Forbidden' } } },
      post: { tags: ['Admin RBAC'], security: [{ bearerAuth: [] }], summary: 'Create destination with coordinate & URL validation', responses: { 201: { description: 'Created' }, 403: { $ref: '#/components/responses/Forbidden' } } },
    },
    '/api/admin/hotels': {
      get: { tags: ['Admin RBAC'], security: [{ bearerAuth: [] }], summary: 'Admin hotel list', responses: { 200: { description: 'Hotels' }, 403: { $ref: '#/components/responses/Forbidden' } } },
      post: { tags: ['Admin RBAC'], security: [{ bearerAuth: [] }], summary: 'Create hotel', responses: { 201: { description: 'Created' }, 403: { $ref: '#/components/responses/Forbidden' } } },
    },
    '/api/admin/guides': {
      get: { tags: ['Admin RBAC'], security: [{ bearerAuth: [] }], summary: 'List guide applications', responses: { 200: { description: 'Guides' }, 403: { $ref: '#/components/responses/Forbidden' } } },
    },
    '/api/admin/reviews': {
      get: { tags: ['Admin RBAC'], security: [{ bearerAuth: [] }], summary: 'Moderation queue for reported/pending reviews', responses: { 200: { description: 'Reviews' }, 403: { $ref: '#/components/responses/Forbidden' } } },
    },
    '/api/admin/users/{id}/role': {
      patch: { tags: ['Admin RBAC'], security: [{ bearerAuth: [] }], summary: 'Assign user role (traveler/guide/admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated role' }, 403: { $ref: '#/components/responses/Forbidden' } } },
    },
    '/api/admin/audit-logs': {
      get: { tags: ['Admin RBAC'], security: [{ bearerAuth: [] }], summary: 'Paginated admin action audit log', responses: { 200: { description: 'Audit logs' }, 403: { $ref: '#/components/responses/Forbidden' } } },
    },
  },
};

module.exports = openApiSpec;
