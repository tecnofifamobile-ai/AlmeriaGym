# Operaciones

Usa Node 24, ejecuta `npm ci` y copia `.env.example` a `.env.local`. Para ejecutar la aplicación con datos crea un proyecto Supabase independiente. Las variables del ejemplo vienen vacías. Consulta [Arquitectura](ARQUITECTURA.md).

La carpeta `supabase` contiene definiciones de esquema y migraciones de referencia. El arranque del esquema de permisos requiere una cuenta verificada y establecer `almeriagym.owner_email` en la sesión SQL que ejecuta la inicialización. Revisa las migraciones históricas antes de usarlas en un entorno nuevo.

Los módulos de WhatsApp se conservan como código de referencia. El worker requiere un servidor propio, credenciales nuevas y el certificado del proyecto propio. El dominio de ejemplo en los archivos de la extensión y Capacitor debe configurarse antes de usarlos.
