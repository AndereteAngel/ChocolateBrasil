# Chocolate Brasil

Aplicación familiar e independiente para organizar los gastos compartidos de un viaje. La idea es que cada integrante pueda cargar gastos desde su celular y ver cómo se reparten las cuentas, sin hacer cálculos a mano.

**Sitio:** [Chocolate Brasil](https://amazing-kataifi-0d6db0.netlify.app/)

## Stack
- React + Vite
- Supabase (proyecto propio: `chocolate-brasil`)
- Netlify (hosting y deploys)

## Desarrollo local
1. Instalar Node.js LTS.
2. Ejecutar `npm install`.
3. Copiar `.env.example` a `.env` y completar la clave publishable de Supabase.
4. Ejecutar `npm run dev`.

## Variables
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

La clave publishable puede estar en el cliente y siempre debe acompañarse de políticas RLS correctamente configuradas. Nunca agregar claves secretas o service-role al frontend.

## Estado
La aplicación está en desarrollo. Antes de usarla con información real, deben estar completas y verificadas la autenticación, las invitaciones, la persistencia de gastos y las políticas RLS.

## Licencia
Este proyecto se distribuye bajo la licencia [MIT](LICENSE). Las contribuciones deben respetar los derechos de autor y las licencias de los recursos de terceros.

## Comunidad
La participación en este proyecto se rige por el [Código de conducta](CODE_OF_CONDUCT.md).

