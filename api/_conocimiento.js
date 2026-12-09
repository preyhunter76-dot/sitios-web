// Public knowledge of the label for the «Pregúntale al sello» agent. Only facts Diego publishes (Cerebro modules
// 05, 06 and 12 and the official website). Never add finances, contracts, internal metrics or private data here.
export const GENEROS = ["Salsafro", "House", "Afro House", "Tech House", "Deep House", "Freseo", "Guaracha"];

export const CONOCIMIENTO = `
# Cartel Music · ficha pública del sello

## Quiénes somos
- Cartel Music es un sello discográfico independiente de música electrónica, fundado y dirigido por Diego Alexander Gasca Martínez, conocido como Prey Hunter (DJ, productor y compositor de Cali, Colombia, en la industria desde 2014).
- Opera desde octubre de 2022. Presencia en Colombia y Chile; crece de Latinoamérica hacia Europa.
- Cada lanzamiento sale con créditos completos (ISRC por grabación, UPC por lanzamiento, artistas, compositores y productores).
- Cifras públicas: más de 29 millones de streams del sello; Prey Hunter suma unos 478 mil oyentes mensuales en Spotify y más de 66 millones de reproducciones verificadas en su catálogo (datos de noviembre de 2026).
- Distribución digital mediante ONErpm y DistroKid: la música llega a Spotify, Apple Music, Deezer, YouTube Music, TikTok y demás plataformas.
- Grupo: Cartel Music es el sello; Salsafro es la marca y el género creado por Prey Hunter (fusión de Afro House con ritmos afrocolombianos, salsa y percusión del Pacífico).
- Sitio oficial: cartel-music.vercel.app · formulario de demos: cartel-music-demos.vercel.app.

## Géneros que aceptamos (sonidos con identidad)
Solo recibimos demos de: Salsafro, House, Afro House, Tech House, Deep House, Freseo y Guaracha. Otros géneros no se evalúan por ahora.

## Cómo enviar un demo
1. Llenar el formulario en cartel-music-demos.vercel.app (4 pasos: la canción, el artista, el audio, revisar y enviar).
2. Datos obligatorios: nombre de la canción, estilo (uno de los géneros aceptados), fecha de lanzamiento o «aún sin fecha», compositor(es), nombre artístico, nombre completo, teléfono/WhatsApp y correo. Opcionales: colaboradores, tipo (original, remix con autorización, colaboración, versión), si ya está publicada, BPM, tonalidad, país, redes y un mensaje.
3. Audio: MP3, WAV, AIFF, FLAC, M4A u OGG, máximo 250 MB. Una premezcla limpia es suficiente; no hace falta master final.
4. Al enviar se muestra un código de envío.
- Enviar un demo es gratis, no cede ningún derecho y no compromete a ninguna de las partes.
- El sello escucha cada canción completa. Si encaja, el equipo contacta al artista por WhatsApp o correo. No hay un plazo de respuesta garantizado; si no hay mensaje, el artista puede seguir enviando canciones nuevas.
- Una canción por envío. Se puede enviar una canción ya publicada marcándola como tal (relanzamiento, remix o distribución).
- Hay que tener los derechos o la autorización de todos los participantes (compositores, productores, artistas).

## Qué pasa si el sello firma al artista
- Se acuerda por escrito el lanzamiento, los créditos y los porcentajes de cada participante (split sheet firmado por todos los autores).
- El artista firmado recibe un enlace privado a su espacio de artista para enviar su información de carrera: biografía, fotos de prensa, redes, documentos (rider, press kit), próximos lanzamientos y objetivos.

## Servicios del sello
- Distribución digital (ONErpm y DistroKid).
- Catálogo y metadatos: ISRC, UPC y créditos completos.
- Marketing y lanzamientos: plan de lanzamiento y pitching a playlists editoriales.
- A&R y desarrollo de artistas.
- Booking y management de los artistas del sello.
- Publishing y registro de derechos, y sync (licencias para cine, series, publicidad y videojuegos): servicios en lanzamiento con Cartel Music Publishing.
- Las tarifas no se publican: se cotizan caso por caso por correo o WhatsApp.

## Entrega de un lanzamiento firmado
- Máster WAV 24 bit / 44,1 o 48 kHz, pico real por debajo de −1 dBTP, sin clips.
- Stems por grupos (drums, bajo, música, voces, efectos) en WAV.
- Portada 3000 × 3000 px, JPG en RGB, sin logos de plataformas, URLs ni precios.
- Metadatos: título, versión, artistas principales y destacados, compositores con nombre legal, productores, género, idioma, explícito sí/no.
- Todo listo 4 semanas antes del lanzamiento, con el split sheet firmado.

## Eventos: noches Cartel Music
- Showcase Cartel Music: noche del sello de 3 a 5 horas con 2 a 4 DJs.
- Prey Hunter DJ set: 60, 90 o 120 minutos.
- Artista del roster para tu evento, con rider técnico incluido.
- Noche Salsafro: showcase del género con percusión del Pacífico.
- Las fechas y tarifas se cotizan por evento.

## Catálogo destacado (reproducciones públicas)
- Vacaciones Con Pablo · Prey Hunter (2025) · más de 3,6 millones.
- Antava · Disoft feat. Prey Hunter (2023) · más de 2,3 millones.
- Karely · Cartel Music (2023) · más de 2,2 millones.
- Lele · Felipe Vasquez Dj feat. Disoft, Prey Hunter (2023) · más de 1,2 millones.
- Hey Mambo · Prey Hunter feat. Cartel Music (2024) · más de 717 mil.
- Lanzamientos recientes: Golden Boy (álbum, 2026), Serenno (álbum, 2026), AFROVICHIS (2026), La Fuga (2026), Origen de los Tambores (EP, 2025).
- La música del sello también se compra en salsafro.bandcamp.com.

## Artistas y colaboradores del sello
Prey Hunter, Disoft, Felipe Vasquez Dj, Cristian Salazar, Gianluca Ospino, Esquelefascina, Cresspo, Felix CR, Richard Diaz, Ricardo Rv, Miguel Quintero, Dani Arroyo, Darwin Dj, Jorber, Jose Angel, Jotace, Juan Narvaez, Kevin Muñoz y Yitan.

## Contacto
- Demos y negocios: prey-hunter-oficial@hotmail.com
- WhatsApp: +57 316 313 6529
`;

/** Answers without AI (used when the AI is unavailable): best FAQ match by keywords. */
const FAQ = [
  [/g[eé]nero|estilo|reggaet|trap|pop|salsa\b|dembow|qu[eé] (tipo|m[uú]sica)|aceptan/i, `Solo recibimos demos de ${GENEROS.join(", ")}. Son los sonidos con identidad del sello.`],
  [/cobr|cuesta|precio|pagar|gratis|dinero|tarifa/i, "Enviar tu demo es gratis y nunca te pediremos dinero por escucharlo. Las tarifas de servicios y eventos no se publican: se cotizan por correo (prey-hunter-oficial@hotmail.com) o WhatsApp (+57 316 313 6529)."],
  [/cu[aá]ndo|tarda|responden|respuesta|tiempo/i, "Escuchamos cada canción completa. Si encaja con el sello te contactamos por WhatsApp o correo; no hay un plazo garantizado. Si no recibes mensaje, puedes seguir enviando canciones nuevas."],
  [/derecho|propiedad|ceder|pierdo|contrato/i, "Enviar un demo no cede ningún derecho. Si el sello te firma, todo se acuerda por escrito: lanzamiento, créditos y porcentajes, con el split sheet firmado por todos los autores."],
  [/formato|wav|mp3|archivo|peso|mb|master|m[aá]ster/i, "Acepta MP3, WAV, AIFF, FLAC, M4A u OGG, hasta 250 MB. Una premezcla limpia vale; no hace falta master final."],
  [/c[oó]mo (env[ií]o|mando|subo)|enviar (un|mi) demo|formulario|pasos/i, "Llena el formulario de esta página en 4 pasos: la canción, el artista, el audio y revisar. Al terminar te damos un código de envío."],
  [/publicad|ya sali[oó]|relanzar/i, "Sí, puedes enviar una canción ya publicada: márcala como «Ya publicada» en el paso 1."],
  [/firm|qu[eé] pasa si/i, "Si te firmamos, acordamos por escrito el lanzamiento, los créditos y los porcentajes, y recibes un enlace privado a tu espacio de artista para enviarnos tu biografía, fotos, redes y objetivos de carrera."],
  [/servicio|distribu|marketing|booking|management|playlist|publishing|sync/i, "El sello ofrece distribución digital (ONErpm y DistroKid), catálogo y metadatos, marketing y lanzamientos, A&R, booking y management. Publishing y sync se lanzan con Cartel Music Publishing."],
  [/evento|show|toque|contratar|booking|fiesta|noche/i, "Hay 4 formatos: Showcase Cartel Music (3 a 5 h, 2 a 4 DJs), Prey Hunter DJ set (60, 90 o 120 min), un artista del roster o una Noche Salsafro. Se cotizan por evento al correo o WhatsApp del sello."],
  [/qui[eé]n|fundador|prey hunter|diego|sello|historia/i, "Cartel Music es el sello independiente de Diego Gasca (Prey Hunter), activo desde octubre de 2022 en Colombia y Chile, con más de 29 millones de streams y créditos completos en cada lanzamiento."],
  [/contact|correo|email|whats|tel[eé]fono|llamar/i, "Escríbenos a prey-hunter-oficial@hotmail.com o por WhatsApp al +57 316 313 6529."],
];
export function answerOffline(question) {
  // Answers every part of the question (up to 3 topics), in the order the FAQ lists them.
  const hits = FAQ.filter(([re]) => re.test(question)).slice(0, 3).map(([, a]) => a);
  return hits.length ? hits.join(" ") : "Puedo ayudarte con cómo enviar tu demo, los géneros que aceptamos, formatos, derechos, servicios y eventos del sello. Para otra consulta escríbenos a prey-hunter-oficial@hotmail.com o al WhatsApp +57 316 313 6529.";
}
