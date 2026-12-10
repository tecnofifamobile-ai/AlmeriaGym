// El seguimiento de errores se conserva en servidor y acciones. Evitamos
// cargar el SDK completo de Sentry en cada navegador: era, con diferencia, el
// mayor bloque comun de JavaScript de la aplicacion.
export const onRouterTransitionStart = () => undefined;
