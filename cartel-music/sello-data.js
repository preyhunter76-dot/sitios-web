// Cartel Music · apartados de sello grande (destacado, videos, noticias, grupo, historia y redes).
// Datos reales del Cerebro Central (módulos 03, 05, 06 y 12) y de los sitios del ecosistema. Sin cifras inventadas.
window.CM2 = {
  demosUrl: "https://cartel-music-demos.vercel.app",
  publishingUrl: "https://cartel-music-publishing.vercel.app",
  spotify: "https://open.spotify.com/artist/7HWCje6tPWnHnBHxXiwrsM",
  bandcamp: "https://salsafro.bandcamp.com",

  // Lanzamiento destacado (como el «Out now» de los sellos grandes)
  destacado: {
    tag: "Ya disponible", tipo: "Álbum · 17 temas · 2026", titulo: "Golden Boy", artista: "Prey Hunter",
    texto: "El álbum más grande del catálogo: Afro House, Salsafro y percusión del Pacífico en 17 temas producidos desde Cali.",
    img: "img/covers/golden-boy.webp",
  },

  // Videos oficiales en YouTube (canal de Prey Hunter)
  videos: [
    { id: "GWoGXxP9xGM", t: "I Like It · Video oficial", d: "Más de 11 M de vistas" },
    { id: "2kk2d5GUxXE", t: "Afro House & Salsafro · Live Set 2026", d: "Live set" },
    { id: "YUVgJx4vkDI", t: "Scarface · Visualizer", d: "Visualizer" },
    { id: "0mAJgAFQ6ts", t: "Capaz · ft. Felix CR", d: "Video" },
    { id: "zjkkn_6GbDI", t: "Live Set", d: "Live set" },
    { id: "uwXf-HbBuZc", t: "Relaxxx", d: "Video" },
    { id: "lhEn-nzkxMQ", t: "Dentro De Mi", d: "Video" },
  ],
  canal: "https://www.youtube.com/channel/UCh9PJ6voJWT6-G1YXtLo1Mw",

  // Noticias del sello (hechos reales; fechas del catálogo)
  noticias: [
    { f: "Dic 2026", cat: "Sello", t: "Cartel Music abre su portal de demos", d: "Los artistas envían su canción con ficha completa y la escuchamos de principio a fin. Sonidos con identidad: Salsafro, House, Afro House, Tech House, Deep House, Freseo y Guaracha.", img: "img/frog-studio-640.webp", href: "https://cartel-music-demos.vercel.app" },
    { f: "Dic 2026", cat: "Publishing", t: "Nace Cartel Music Publishing", d: "La editorial del grupo, junto a Salsafro Publishing y Prey Hunter Publishing, para cuidar las obras y a los compositores del catálogo.", img: "img/frog-firma-640.webp", href: "https://cartel-music-publishing.vercel.app" },
    { f: "2026", cat: "Lanzamiento", t: "Golden Boy: 17 temas de Prey Hunter", d: "El nuevo álbum ya está en todas las plataformas.", img: "img/covers/golden-boy.webp", href: "https://open.spotify.com/artist/7HWCje6tPWnHnBHxXiwrsM" },
    { f: "2026", cat: "Lanzamiento", t: "Serenno, el álbum de 11 temas", d: "Otro capítulo del sonido Salsafro en el catálogo del sello.", img: "img/covers/serenno.webp", href: "https://open.spotify.com/artist/7HWCje6tPWnHnBHxXiwrsM" },
    { f: "Catálogo", cat: "Hito", t: "Vacaciones Con Pablo supera 3,6 M de reproducciones", d: "La obra más escuchada del sello, por encima de Antava, Karely y Lele.", img: "img/covers/vacaciones-con-pablo.webp", href: "https://open.spotify.com/artist/7HWCje6tPWnHnBHxXiwrsM" },
  ],

  // Grupo Cartel Music: divisiones
  grupo: [
    { n: "Cartel Music", r: "Sello discográfico", d: "Lanzamientos, distribución, marketing, A&R y booking de los artistas del sello.", href: "#inicio", logo: "img/logos/cartel-music-sm.png" },
    { n: "Cartel Music Publishing", r: "Editorial", d: "Administración de obras, registro de derechos de autor, sync y desarrollo de compositores.", href: "https://cartel-music-publishing.vercel.app", logo: "img/logos/cartel-music-sm.png" },
    { n: "Salsafro Publishing", r: "Editorial asociada", d: "El catálogo editorial del género Salsafro y de sus compositores.", href: "https://cartel-music-publishing.vercel.app/#salsafro", logo: "img/logos/salsafro-sm.png" },
    { n: "Prey Hunter Publishing", r: "Editorial asociada", d: "Las obras de Prey Hunter como compositor: más de 140 créditos acreditados.", href: "https://cartel-music-publishing.vercel.app/#prey-hunter", logo: "img/logos/prey-hunter-sm.png" },
    { n: "Cartel Demos", r: "A&R · Demos", d: "El portal donde los artistas envían su música y los firmados trabajan su carrera con el sello.", href: "https://cartel-music-demos.vercel.app", logo: "img/logos/cartel-music-sm.png" },
    { n: "Salsafro", r: "Marca y género", d: "El género creado en Cali: Afro House, salsa y percusión del Pacífico colombiano.", href: "https://salsafro.vercel.app", logo: "img/logos/salsafro-sm.png" },
  ],

  // Sobre el sello: historia
  historia: [
    ["2014", "Diego Gasca empieza como Prey Hunter: DJ, productor y compositor en Cali, Colombia."],
    ["Oct 2022", "Nace Cartel Music, un sello independiente sin disquera detrás, con distribución por ONErpm y DistroKid."],
    ["2023", "Antava, Karely y Lele: tres obras del sello que hoy superan el millón de reproducciones cada una."],
    ["2025", "Vacaciones Con Pablo llega a más de 3,6 M de reproducciones."],
    ["2026", "Golden Boy y Serenno, portal de demos y Cartel Music Publishing. El sello crece de Latinoamérica a Europa."],
  ],
  generos: ["Salsafro", "Afro House", "House", "Tech House", "Deep House", "Freseo", "Guaracha"],

  // Redes oficiales
  redes: [
    ["Spotify", "https://open.spotify.com/artist/7HWCje6tPWnHnBHxXiwrsM"],
    ["Apple Music", "https://music.apple.com/co/artist/prey-hunter/1380533892"],
    ["YouTube", "https://www.youtube.com/channel/UCh9PJ6voJWT6-G1YXtLo1Mw"],
    ["Instagram", "https://www.instagram.com/preyhunterdj/"],
    ["TikTok", "https://www.tiktok.com/@preyhunterdj"],
    ["SoundCloud", "https://soundcloud.com/prey_hunter"],
    ["Bandcamp", "https://salsafro.bandcamp.com"],
  ],
};
