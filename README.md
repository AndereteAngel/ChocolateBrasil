# Chocolate Brasil

Aplicación independiente para organizar los gastos compartidos de un viaje.

## Stack
- React + Vite
- Supabase (proyecto propio: `chocolate-brasil`)
- Netlify (sitio independiente, pendiente de vincular)

## Desarrollo local
1. Instalar Node.js LTS.
2. Ejecutar `npm install`.
3. Copiar `.env.example` a `.env` y completar la clave publishable de Supabase.
4. Ejecutar `npm run dev`.

## Variables
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

La clave publishable puede estar en el cliente y siempre debe acompañarse de RLS. Nunca agregar claves secretas o service-role al frontend.

## Estado
Primera entrega: identidad visual y prototipo interactivo local. El registro, la invitación al viaje, la persistencia de gastos y la liquidación final requieren completar el modelo de datos y las políticas RLS antes de habilitar uso real.
