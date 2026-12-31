// Penitencias para cuando nadie adivina la palabra. Todas se pueden hacer en
// persona o por videollamada, sin material, sin riesgo y para cualquier edad.
// Es la lista de partida: en cada sala el anfitrión puede quitar y añadir.

export const DEFAULT_PENANCES: string[] = [
  'Canta el estribillo de tu canción favorita.',
  'Baila 20 segundos sin música.',
  'Imita a un animal hasta que alguien lo adivine.',
  'Cuenta un chiste. Si nadie se ríe, cuenta otro.',
  'Habla como un robot hasta que acabe la próxima ronda.',
  'Di un trabalenguas tres veces seguidas sin equivocarte.',
  'Dile algo bonito a cada jugador.',
  'Imita a otro jugador hasta que adivinen quién es.',
  'Cuenta la última vez que hiciste el ridículo.',
  'Di el abecedario al revés, hasta donde llegues.',
  'Narra lo que está pasando como si fuera un partido de fútbol.',
  'Habla sin usar la letra A durante un minuto.',
  'Pon tu mejor cara de foto de carné y aguántala 15 segundos.',
  'Inventa un poema de cuatro versos sobre quien tienes más cerca.',
  'Representa una película con mímica hasta que la adivinen.',
  'Habla cantando hasta tu próximo turno.',
  'Vende un objeto que tengas a mano como en la teletienda.',
  'Cuenta algo de ti que nadie de la partida sepa.',
  'Aguanta un minuto sin reírte mientras los demás lo intentan.',
  'Da las noticias de hoy como si fueras presentador de televisión.',
  'Dibuja a otro jugador con los ojos cerrados y enseña el resultado.',
  'Tararea una canción hasta que alguien la reconozca.',
  'Saluda a todos con tres acentos distintos.',
  'Los demás te hacen una pregunta y tienes que contestarla.',
];

/** Contra el bot no hay público: solo las que se pueden hacer a solas. */
export const SOLO_PENANCES: string[] = [
  'Canta el estribillo de tu canción favorita en voz alta.',
  'Baila 20 segundos sin música.',
  'Di un trabalenguas tres veces seguidas sin equivocarte.',
  'Di el abecedario al revés, hasta donde llegues.',
  'Haz diez saltos o levántate y siéntate diez veces.',
  'Pon tu mejor cara de foto de carné y aguántala 15 segundos.',
  'Inventa un poema de cuatro versos sobre un globo pinchado.',
  'Da las noticias de hoy como si fueras presentador de televisión.',
  'Dibuja un gato con los ojos cerrados.',
  'Narra tu próxima jugada como si fuera un partido de fútbol.',
  'Escribe tu nombre con la otra mano.',
  'Mándale un mensaje bonito a alguien que quieras.',
  'Ordena una cosa que tengas a mano.',
  'Bebe un vaso de agua y brinda por el bot.',
  'Cuenta de 50 a 0 de tres en tres.',
];

export const MAX_PENANCES = 60;
export const MAX_PENANCE_LENGTH = 120;
