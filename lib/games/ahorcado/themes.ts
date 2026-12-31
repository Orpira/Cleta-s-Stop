// Banco de palabras y frases del Ahorcado, clasificado por temas. Para añadir
// un tema basta con sumarlo aquí: aparece solo en la configuración de la sala.
// - words: una sola palabra. - phrases: dos palabras o más (máx. 40 caracteres).
// Las tildes se muestran al destaparse, pero se juega sin ellas (la Ñ sí cuenta).

export interface Theme {
  id: string;
  label: string;
  icon: string;
  words: string[];
  phrases: string[];
}

export const THEMES: Theme[] = [
  {
    id: 'animales',
    label: 'Animales',
    icon: '🦊',
    words: [
      'Elefante', 'Murciélago', 'Cocodrilo', 'Mariposa', 'Hipopótamo', 'Jirafa', 'Canguro', 'Pingüino', 'Delfín',
      'Tortuga', 'Rinoceronte', 'Ardilla', 'Camaleón', 'Cigüeña', 'Luciérnaga', 'Mapache', 'Pulpo', 'Avestruz',
      'Leopardo', 'Erizo',
    ],
    phrases: [
      'Oso polar', 'Caballito de mar', 'Estrella de mar', 'Perro pastor', 'Gato montés', 'Águila real',
      'Tiburón blanco', 'Ballena azul', 'Oso hormiguero', 'Escarabajo pelotero', 'Pájaro carpintero', 'Mono aullador',
    ],
  },
  {
    id: 'comida',
    label: 'Comida y bebida',
    icon: '🍕',
    words: [
      'Croqueta', 'Empanada', 'Aguacate', 'Chocolate', 'Espaguetis', 'Hamburguesa', 'Mermelada', 'Gazpacho',
      'Limonada', 'Berenjena', 'Albóndiga', 'Mantequilla', 'Zanahoria', 'Garbanzo', 'Ceviche', 'Arepa', 'Piña',
      'Buñuelo', 'Calabacín', 'Frambuesa',
    ],
    phrases: [
      'Tortilla de patatas', 'Arroz con leche', 'Pan con tomate', 'Café con leche', 'Huevos fritos con jamón',
      'Sopa de verduras', 'Tarta de queso', 'Bandeja paisa', 'Ensalada de frutas', 'Zumo de naranja',
      'Pollo al horno', 'Helado de vainilla',
    ],
  },
  {
    id: 'lugares',
    label: 'Países y ciudades',
    icon: '🌍',
    words: [
      'Colombia', 'Portugal', 'Marruecos', 'Argentina', 'Australia', 'Dinamarca', 'Bilbao', 'Bogotá', 'Cartagena',
      'Estambul', 'Ámsterdam', 'Barcelona', 'Finlandia', 'Jamaica', 'Singapur', 'Venecia', 'España', 'Uruguay',
      'Budapest', 'Medellín',
    ],
    phrases: [
      'Nueva York', 'Costa Rica', 'Buenos Aires', 'Ciudad del Cabo', 'San Sebastián', 'Nueva Zelanda',
      'República Dominicana', 'Santiago de Compostela', 'Río de Janeiro', 'Corea del Sur', 'Ciudad de México',
      'Arabia Saudí',
    ],
  },
  {
    id: 'deportes',
    label: 'Deportes',
    icon: '⚽',
    words: [
      'Baloncesto', 'Natación', 'Ciclismo', 'Atletismo', 'Balonmano', 'Gimnasia', 'Esgrima', 'Voleibol', 'Piragüismo',
      'Árbitro', 'Portería', 'Entrenador', 'Medalla', 'Maratón', 'Raqueta', 'Escalada', 'Waterpolo', 'Trofeo',
      'Patinaje', 'Prórroga',
    ],
    phrases: [
      'Tarjeta amarilla', 'Fuera de juego', 'Salto de altura', 'Tiro con arco', 'Balón de oro', 'Vuelta ciclista',
      'Medalla de plata', 'Tenis de mesa', 'Saque de esquina', 'Carrera de relevos', 'Pelota vasca',
      'Lanzamiento de peso',
    ],
  },
  {
    id: 'cine',
    label: 'Cine y series',
    icon: '🎬',
    words: [
      'Titanic', 'Gladiador', 'Tiburón', 'Casablanca', 'Matrix', 'Psicosis', 'Palomitas', 'Director', 'Guionista',
      'Taquilla', 'Protagonista', 'Documental', 'Villano', 'Estreno', 'Cortometraje', 'Animación', 'Suspense',
      'Temporada', 'Alfombra', 'Subtítulos',
    ],
    phrases: [
      'El padrino', 'La casa de papel', 'Regreso al futuro', 'Juego de tronos', 'El señor de los anillos',
      'La guerra de las galaxias', 'El laberinto del fauno', 'Parque Jurásico', 'La lista de Schindler',
      'Efectos especiales', 'Banda sonora', 'Actor de reparto',
    ],
  },
  {
    id: 'musica',
    label: 'Música',
    icon: '🎵',
    words: [
      'Guitarra', 'Acordeón', 'Saxofón', 'Trompeta', 'Vallenato', 'Flamenco', 'Orquesta', 'Partitura', 'Estribillo',
      'Micrófono', 'Concierto', 'Batería', 'Cumbia', 'Violonchelo', 'Melodía', 'Castañuelas', 'Reguetón', 'Bolero',
      'Pandereta', 'Cantautor',
    ],
    phrases: [
      'Clave de sol', 'Director de orquesta', 'Guitarra eléctrica', 'Gira mundial', 'Disco de platino',
      'Música en directo', 'Karaoke con amigos', 'Canción de cuna', 'Salsa y merengue', 'Coro de la iglesia',
      'Festival de verano', 'Cuerdas vocales',
    ],
  },
  {
    id: 'profesiones',
    label: 'Profesiones',
    icon: '👩‍🚒',
    words: [
      'Bombero', 'Arquitecta', 'Fontanero', 'Periodista', 'Veterinaria', 'Electricista', 'Carpintero', 'Astronauta',
      'Panadera', 'Farmacéutico', 'Programadora', 'Peluquero', 'Traductora', 'Cirujano', 'Jardinero', 'Fotógrafa',
      'Camarero', 'Cartero', 'Albañil', 'Enfermera',
    ],
    phrases: [
      'Piloto de avión', 'Guía turístico', 'Conductor de autobús', 'Profesora de música', 'Ingeniero de sonido',
      'Diseñador gráfico', 'Azafata de vuelo', 'Jefe de cocina', 'Técnico de sistemas', 'Médico de familia',
      'Capitán de barco', 'Mozo de almacén',
    ],
  },
  {
    id: 'casa',
    label: 'Casa y objetos',
    icon: '🏠',
    words: [
      'Lavadora', 'Frigorífico', 'Paraguas', 'Almohada', 'Destornillador', 'Cafetera', 'Escalera', 'Lámpara',
      'Tenedor', 'Calendario', 'Aspiradora', 'Mochila', 'Cremallera', 'Sartén', 'Espejo', 'Ventilador', 'Pijama',
      'Bolígrafo', 'Telaraña', 'Alfombra',
    ],
    phrases: [
      'Mando a distancia', 'Cepillo de dientes', 'Mesa de noche', 'Máquina de coser', 'Reloj de pared',
      'Secador de pelo', 'Bombilla fundida', 'Llave inglesa', 'Tabla de planchar', 'Cubo de basura',
      'Sofá cama', 'Papel de regalo',
    ],
  },
  {
    id: 'naturaleza',
    label: 'Naturaleza',
    icon: '🌿',
    words: [
      'Volcán', 'Cascada', 'Montaña', 'Girasol', 'Tormenta', 'Desierto', 'Glaciar', 'Terremoto', 'Orquídea',
      'Relámpago', 'Eucalipto', 'Archipiélago', 'Península', 'Bosque', 'Huracán', 'Acantilado', 'Margarita',
      'Primavera', 'Otoño', 'Granizo',
    ],
    phrases: [
      'Puesta de sol', 'Aurora boreal', 'Selva tropical', 'Luna llena', 'Marea baja', 'Cordillera de los Andes',
      'Arrecife de coral', 'Lluvia de estrellas', 'Bosque de hayas', 'Copos de nieve', 'Flor de loto',
      'Viento del norte',
    ],
  },
  {
    id: 'ciencia',
    label: 'Ciencia y tecnología',
    icon: '🔬',
    words: [
      'Algoritmo', 'Satélite', 'Microscopio', 'Electricidad', 'Gravedad', 'Telescopio', 'Contraseña', 'Molécula',
      'Ordenador', 'Navegador', 'Dinosaurio', 'Vacuna', 'Planeta', 'Oxígeno', 'Teclado', 'Bacteria', 'Internet',
      'Neurona', 'Servidor', 'Robótica',
    ],
    phrases: [
      'Inteligencia artificial', 'Agujero negro', 'Sistema solar', 'Tabla periódica', 'Base de datos',
      'Velocidad de la luz', 'Copia de seguridad', 'Energía renovable', 'Teléfono móvil', 'Estación espacial',
      'Disco duro', 'Red social',
    ],
  },
  {
    id: 'historia',
    label: 'Historia y personajes',
    icon: '🏛️',
    words: [
      'Cleopatra', 'Napoleón', 'Cervantes', 'Einstein', 'Faraón', 'Gladiadores', 'Vikingos', 'Pirámide', 'Aristóteles',
      'Mozart', 'Picasso', 'Castillo', 'Renacimiento', 'Emperador', 'Caballero', 'Pergamino', 'Magallanes', 'Acueducto',
      'Mitología', 'Arqueóloga',
    ],
    phrases: [
      'Simón Bolívar', 'Leonardo da Vinci', 'Cristóbal Colón', 'Marie Curie', 'Frida Kahlo', 'Revolución francesa',
      'Imperio romano', 'Edad de Piedra', 'Julio César', 'Muralla china', 'Caballo de Troya', 'Nelson Mandela',
    ],
  },
  {
    id: 'refranes',
    label: 'Refranes y dichos',
    icon: '💬',
    words: [],
    phrases: [
      'A quien madruga Dios le ayuda', 'Más vale tarde que nunca', 'Perro ladrador, poco mordedor',
      'En boca cerrada no entran moscas', 'El que ríe el último ríe mejor', 'No hay mal que por bien no venga',
      'Dime con quién andas y te diré quién eres', 'Ojos que no ven, corazón que no siente',
      'De tal palo, tal astilla', 'Cuando el río suena, agua lleva', 'A caballo regalado no le mires el diente',
      'Quien mucho abarca, poco aprieta', 'Más vale prevenir que curar', 'Al mal tiempo, buena cara',
      'Zapatero a tus zapatos', 'Camarón que se duerme se lo lleva el río', 'La práctica hace al maestro',
      'Poco a poco se llega lejos', 'Estar en las nubes', 'Ser pan comido',
    ],
  },
];

export const ALL_THEME_IDS = THEMES.map((t) => t.id);

export function themeById(id: string): Theme | undefined {
  return THEMES.find((t) => t.id === id);
}
