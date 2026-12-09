// Ayudas de la función del asistente. El envío de demos vive en Supabase (supabase/functions/cartel).
export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
