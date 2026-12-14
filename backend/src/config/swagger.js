import swaggerJsdoc from 'swagger-jsdoc';

const options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'PinkRide Goa API',
      version: '1.0.0',
      description:
        'Full-stack auto-rickshaw booking platform empowering women auto-rickshaw drivers across Goa, India. Safe Rides. Empowered Women.',
    },
    servers: [
      {
        url: '/api',
        description: 'PinkRide Goa REST API v1',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: ['./src/routes/*.js'],
};

export const swaggerSpec = swaggerJsdoc(options);
