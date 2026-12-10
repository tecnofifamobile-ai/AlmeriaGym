# AlmeriaGym

Copia pública del código de la aplicación de gestión de gimnasia acrobática. Esta copia parte de la versión publicada en la rama principal y usa datos ficticios en las plantillas.

Para ejecutar la aplicación con datos, configura un proyecto Supabase independiente con las variables de `.env.example`. El worker de WhatsApp requiere su propia infraestructura y sesión. [Instalación](docs/OPERACIONES.md) · [Arquitectura](docs/ARQUITECTURA.md)

## Base de datos de prueba

Con Node 24 y Docker, ejecuta:

```bash
npm ci
npm run demo
```

Abre `http://localhost:3000` e inicia sesión con `demo@example.test`. La contraseña se genera en `.local/almeriagym-demo-password`. La primera ejecución descarga las imágenes de Supabase. Si solo necesitas la base y su API local, ejecuta `npm run db:demo`.

El grupo **Grupo de Escuela · Demo** contiene cuatro fichas ficticias: Fernando Arraez, Lucas Berenguel, Miguel Rubí y Adrián Payán. Las fechas de nacimiento son inventadas y las fichas carecen de teléfonos, fotografías y documentos. El entorno de prueba usa sus propios contenedores y conserva las ediciones al volver a arrancar. [Datos de prueba](supabase/demo.sql)
