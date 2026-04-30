// stateData.js — All Indian states with places, featured cities, and distances

const STATES = {
  "andhra-pradesh": {
    name: "Andhra Pradesh",
    tagline: "Land of Temples & Coastline",
    emoji: "🛕",
    color: "#d84315",
    cities: [
      {
        id: "tirupati", name: "Tirupati", featured: true,
        desc: "Most visited pilgrimage city in the world — home of Lord Venkateswara",
        places: [
          { name: "Tirumala Venkateswara Temple", type: "Spiritual", dist: 0,  time: "4h" },
          { name: "Akasha Ganga Waterfalls",       type: "Nature",   dist: 4,  time: "1h" },
          { name: "Sri Govindarajaswamy Temple",   type: "Spiritual",dist: 2,  time: "1h" },
          { name: "Chandragiri Fort",               type: "Heritage", dist: 15, time: "1.5h" },
          { name: "ISKCON Tirupati",                type: "Spiritual",dist: 6,  time: "1h" },
        ]
      },
      {
        id: "vizag", name: "Visakhapatnam (Vizag)", featured: true,
        desc: "City of Destiny — port, hills, beaches and submarine museum",
        places: [
          { name: "RK Beach",                    type: "Beach",    dist: 0,   time: "2h" },
          { name: "INS Kurusura Submarine Museum",type: "Heritage", dist: 2,   time: "1.5h" },
          { name: "Kailasagiri Hill Park",        type: "Scenic",   dist: 8,   time: "2h" },
          { name: "Araku Valley",                 type: "Nature",   dist: 115, time: "3h" },
          { name: "Borra Caves",                  type: "Nature",   dist: 90,  time: "2h" },
        ]
      },
      {
        id: "amaravati", name: "Amaravati Region", featured: false,
        desc: "Ancient Buddhist heritage site and new state capital region",
        places: [
          { name: "Amaravati Stupa",       type: "Heritage",  dist: 0,  time: "2h" },
          { name: "Undavalli Caves",       type: "Heritage",  dist: 14, time: "1.5h" },
          { name: "Kondapalli Fort",       type: "Heritage",  dist: 30, time: "1.5h" },
          { name: "Prakasam Barrage",      type: "Scenic",    dist: 5,  time: "1h" },
        ]
      }
    ]
  },

  "arunachal-pradesh": {
    name: "Arunachal Pradesh",
    tagline: "Land of the Dawn-Lit Mountains",
    emoji: "🏔️",
    color: "#37474f",
    cities: [
      {
        id: "tawang", name: "Tawang", featured: true,
        desc: "High-altitude Buddhist monastery town near the China border",
        places: [
          { name: "Tawang Monastery",        type: "Spiritual", dist: 0,  time: "3h" },
          { name: "Sela Pass",               type: "Scenic",    dist: 78, time: "2h" },
          { name: "Nuranang Falls",          type: "Nature",    dist: 35, time: "1h" },
          { name: "Tawang War Memorial",     type: "Heritage",  dist: 2,  time: "1.5h" },
          { name: "Madhuri Lake",            type: "Nature",    dist: 35, time: "1.5h" },
        ]
      },
      {
        id: "itanagar", name: "Itanagar", featured: false,
        desc: "State capital blending tribal culture and lush greenery",
        places: [
          { name: "Ita Fort",                type: "Heritage",  dist: 0, time: "1.5h" },
          { name: "Ganga Lake",              type: "Nature",    dist: 5, time: "1h" },
          { name: "Jawaharlal Nehru Museum", type: "Cultural",  dist: 3, time: "1.5h" },
          { name: "Gompa Buddhist Temple",   type: "Spiritual", dist: 4, time: "1h" },
        ]
      }
    ]
  },

  "assam": {
    name: "Assam",
    tagline: "Land of the Red River & Blue Hills",
    emoji: "🦏",
    color: "#2e7d32",
    cities: [
      {
        id: "kaziranga", name: "Kaziranga", featured: true,
        desc: "UNESCO World Heritage — home to 2/3 of all one-horned rhinos on Earth",
        places: [
          { name: "Kaziranga National Park Safari", type: "Nature",    dist: 0, time: "4h" },
          { name: "Western Range Elephant Safari",  type: "Adventure", dist: 5, time: "3h" },
          { name: "Kohora Range Watchtower",        type: "Nature",    dist: 3, time: "1.5h" },
          { name: "Orchid Park",                    type: "Nature",    dist: 2, time: "1h" },
        ]
      },
      {
        id: "guwahati", name: "Guwahati", featured: true,
        desc: "Gateway to Northeast India — on the banks of the mighty Brahmaputra",
        places: [
          { name: "Kamakhya Temple",          type: "Spiritual", dist: 0,  time: "2h" },
          { name: "Umananda Island Temple",   type: "Spiritual", dist: 10, time: "2h" },
          { name: "Assam State Zoo",          type: "Nature",    dist: 8,  time: "2h" },
          { name: "Brahmaputra River Cruise", type: "Adventure", dist: 5,  time: "1.5h" },
          { name: "Srimanta Sankardeva Kalakshetra", type: "Cultural", dist: 7, time: "1.5h" },
        ]
      }
    ]
  },

  "bihar": {
    name: "Bihar",
    tagline: "Cradle of Civilizations",
    emoji: "🙏",
    color: "#f57f17",
    cities: [
      {
        id: "bodh-gaya", name: "Bodh Gaya", featured: true,
        desc: "Where Buddha attained enlightenment — most sacred Buddhist site on Earth",
        places: [
          { name: "Mahabodhi Temple",        type: "Spiritual", dist: 0,  time: "2h" },
          { name: "Bodhi Tree",              type: "Spiritual", dist: 0,  time: "1h" },
          { name: "Great Buddha Statue",     type: "Heritage",  dist: 1,  time: "1h" },
          { name: "Nalanda University Ruins",type: "Heritage",  dist: 90, time: "2.5h" },
          { name: "Rajgir Hills",            type: "Scenic",    dist: 100,time: "2h" },
        ]
      },
      {
        id: "patna", name: "Patna", featured: false,
        desc: "Ancient Pataliputra — one of the world's oldest cities",
        places: [
          { name: "Golghar Granary",          type: "Heritage", dist: 0, time: "1h" },
          { name: "Patna Museum",             type: "Cultural", dist: 3, time: "1.5h" },
          { name: "Mahavir Mandir",           type: "Spiritual",dist: 2, time: "1h" },
          { name: "Kumhrar Archaeological Park",type: "Heritage",dist: 5, time: "1.5h" },
        ]
      }
    ]
  },

  "chhattisgarh": {
    name: "Chhattisgarh",
    tagline: "Rice Bowl of India",
    emoji: "🌿",
    color: "#1b5e20",
    cities: [
      {
        id: "raipur", name: "Raipur Region", featured: false,
        desc: "Capital region with temples and tribal heritage",
        places: [
          { name: "Nandan Van Zoo & Safari", type: "Nature",   dist: 0,  time: "3h" },
          { name: "Sirpur Heritage Site",    type: "Heritage", dist: 78, time: "2h" },
          { name: "Rajim Pilgrimage",        type: "Spiritual",dist: 45, time: "1.5h" },
          { name: "Chitrakote Waterfalls",   type: "Nature",   dist: 340,time: "2h" },
        ]
      },
      {
        id: "bastar", name: "Bastar", featured: true,
        desc: "Tribal heartland with dense forests and spectacular waterfalls",
        places: [
          { name: "Chitrakote Falls (Niagara of India)", type: "Nature",   dist: 0,  time: "2h" },
          { name: "Tirathgarh Waterfalls",               type: "Nature",   dist: 35, time: "1.5h" },
          { name: "Bastar Palace",                       type: "Heritage", dist: 38, time: "1h" },
          { name: "Kanger Valley National Park",         type: "Nature",   dist: 27, time: "3h" },
        ]
      }
    ]
  },

  "goa": {
    name: "Goa",
    tagline: "Pearl of the Orient",
    emoji: "🏖️",
    color: "#0277bd",
    cities: [
      {
        id: "north-goa", name: "North Goa", featured: true,
        desc: "Vibrant beaches, nightlife, Portuguese churches & lively beach shacks",
        places: [
          { name: "Calangute Beach",            type: "Beach",    dist: 0,  time: "2h" },
          { name: "Baga Beach",                 type: "Beach",    dist: 2,  time: "2h" },
          { name: "Fort Aguada",                type: "Heritage", dist: 12, time: "1.5h" },
          { name: "Basilica of Bom Jesus",      type: "Heritage", dist: 16, time: "1.5h" },
          { name: "Anjuna Flea Market",         type: "Cultural", dist: 5,  time: "2h" },
          { name: "Chapora Fort",               type: "Heritage", dist: 8,  time: "1h" },
        ]
      },
      {
        id: "south-goa", name: "South Goa", featured: true,
        desc: "Serene beaches, luxury resorts and quieter shores",
        places: [
          { name: "Palolem Beach",      type: "Beach",    dist: 0,  time: "2h" },
          { name: "Colva Beach",        type: "Beach",    dist: 38, time: "2h" },
          { name: "Butterfly Beach",    type: "Nature",   dist: 5,  time: "1.5h" },
          { name: "Cabo de Rama Fort",  type: "Heritage", dist: 19, time: "1h" },
          { name: "Agonda Beach",       type: "Beach",    dist: 10, time: "1.5h" },
        ]
      }
    ]
  },

  "gujarat": {
    name: "Gujarat",
    tagline: "The Jewel of Western India",
    emoji: "🦁",
    color: "#e65100",
    cities: [
      {
        id: "rann-kutch", name: "Rann of Kutch", featured: true,
        desc: "The Great White Desert — salt flats stretching to the horizon under a sea of stars",
        places: [
          { name: "White Rann Sunset Point", type: "Scenic",   dist: 0,   time: "3h" },
          { name: "Dhordo Village & Tent City",type: "Cultural",dist: 5,  time: "2h" },
          { name: "Kalo Dungar (Black Hill)",  type: "Scenic",  dist: 97,  time: "2h" },
          { name: "Wild Ass Sanctuary",        type: "Nature",  dist: 110, time: "3h" },
        ]
      },
      {
        id: "ahmedabad", name: "Ahmedabad", featured: true,
        desc: "India's first UNESCO World Heritage City — walled old city with havelis & stepwells",
        places: [
          { name: "Sabarmati Ashram",      type: "Cultural",  dist: 0,  time: "2h" },
          { name: "Adalaj Stepwell",       type: "Heritage",  dist: 20, time: "1.5h" },
          { name: "Jama Masjid",           type: "Heritage",  dist: 5,  time: "1h" },
          { name: "Kankaria Lake",         type: "Nature",    dist: 7,  time: "1.5h" },
          { name: "Sidi Saiyyed Mosque",   type: "Heritage",  dist: 4,  time: "1h" },
        ]
      },
      {
        id: "somnath", name: "Somnath & Dwarka", featured: false,
        desc: "Pilgrimage circuit of sacred Jyotirlinga temples on the Saurashtra coast",
        places: [
          { name: "Somnath Temple",     type: "Spiritual", dist: 0,   time: "2h" },
          { name: "Dwarkadheesh Temple",type: "Spiritual", dist: 235, time: "2h" },
          { name: "Gir National Park",  type: "Nature",    dist: 43,  time: "4h" },
          { name: "Bhalka Tirth",       type: "Spiritual", dist: 4,   time: "1h" },
        ]
      }
    ]
  },

  "haryana": {
    name: "Haryana",
    tagline: "Land of Historical Battlefields",
    emoji: "⚔️",
    color: "#4e342e",
    cities: [
      {
        id: "kurukshetra", name: "Kurukshetra", featured: true,
        desc: "Sacred land of the Mahabharata and Bhagavad Gita",
        places: [
          { name: "Brahma Sarovar",           type: "Spiritual", dist: 0, time: "2h" },
          { name: "Kurukshetra Panorama Museum",type: "Cultural", dist: 3, time: "1.5h" },
          { name: "Sheikh Chilli's Tomb",     type: "Heritage",  dist: 5, time: "1h" },
          { name: "Sthaneshwar Mahadev Temple",type: "Spiritual",dist: 2, time: "1h" },
        ]
      },
      {
        id: "sultanpur", name: "Sultanpur & Faridabad", featured: false,
        desc: "Bird sanctuary, Surajkund fair and Aravalli landscape",
        places: [
          { name: "Sultanpur Bird Sanctuary", type: "Nature",  dist: 0,  time: "3h" },
          { name: "Surajkund",                type: "Cultural",dist: 20, time: "2h" },
          { name: "Badkhal Lake",             type: "Nature",  dist: 18, time: "1.5h" },
        ]
      }
    ]
  },

  "himachal-pradesh": {
    name: "Himachal Pradesh",
    tagline: "Dev Bhoomi — Land of the Gods",
    emoji: "🏔️",
    color: "#1565c0",
    cities: [
      {
        id: "manali", name: "Manali", featured: true,
        desc: "Snow peaks, adventure sports, apple orchards & the Kullu Valley",
        places: [
          { name: "Solang Valley",     type: "Adventure", dist: 0,  time: "3h" },
          { name: "Rohtang Pass",      type: "Scenic",    dist: 51, time: "4h" },
          { name: "Hadimba Devi Temple",type: "Spiritual",dist: 2,  time: "1h" },
          { name: "Beas River Rafting",type: "Adventure", dist: 3,  time: "2h" },
          { name: "Old Manali Market", type: "Cultural",  dist: 3,  time: "1.5h" },
          { name: "Naggar Castle",     type: "Heritage",  dist: 22, time: "1.5h" },
        ]
      },
      {
        id: "shimla", name: "Shimla", featured: true,
        desc: "The Queen of Hills — colonial architecture on pine-forested ridges",
        places: [
          { name: "Mall Road",         type: "Cultural",  dist: 0,  time: "2h" },
          { name: "Jakhu Temple",      type: "Spiritual", dist: 2,  time: "1.5h" },
          { name: "Kufri",             type: "Adventure", dist: 16, time: "3h" },
          { name: "Christ Church",     type: "Heritage",  dist: 1,  time: "1h" },
          { name: "Chadwick Falls",    type: "Nature",    dist: 7,  time: "1.5h" },
          { name: "Toy Train (Kalka-Shimla)", type: "Adventure", dist: 0, time: "5h" },
        ]
      },
      {
        id: "spiti", name: "Spiti Valley", featured: false,
        desc: "Remote high-altitude desert with ancient monasteries and frozen passes",
        places: [
          { name: "Key Monastery",      type: "Spiritual", dist: 0,  time: "2h" },
          { name: "Chandratal Lake",    type: "Nature",    dist: 80, time: "2h" },
          { name: "Tabo Monastery",     type: "Spiritual", dist: 47, time: "1.5h" },
          { name: "Pin Valley National Park", type: "Nature", dist: 30, time: "3h" },
        ]
      }
    ]
  },

  "jammu-kashmir": {
    name: "Jammu & Kashmir",
    tagline: "Paradise on Earth",
    emoji: "🌸",
    color: "#ad1457",
    cities: [
      {
        id: "srinagar", name: "Srinagar", featured: true,
        desc: "Dal Lake houseboats, Mughal gardens and the Valley of Kashmir",
        places: [
          { name: "Dal Lake & Shikara Ride",  type: "Scenic",    dist: 0,  time: "3h" },
          { name: "Mughal Gardens (Shalimar)", type: "Nature",   dist: 15, time: "2h" },
          { name: "Shankaracharya Temple",    type: "Spiritual", dist: 5,  time: "1.5h" },
          { name: "Hazratbal Shrine",         type: "Spiritual", dist: 6,  time: "1h" },
          { name: "Gulmarg Gondola",          type: "Adventure", dist: 56, time: "4h" },
        ]
      },
      {
        id: "pahalgam", name: "Pahalgam", featured: true,
        desc: "Valley of Shepherds — river rafting, pine forests and Betaab Valley",
        places: [
          { name: "Betaab Valley",         type: "Scenic",    dist: 0,  time: "2h" },
          { name: "Aru Valley",            type: "Nature",    dist: 12, time: "2h" },
          { name: "Baisaran Meadows",      type: "Nature",    dist: 5,  time: "2h" },
          { name: "Lidder River Rafting",  type: "Adventure", dist: 3,  time: "2h" },
        ]
      }
    ]
  },

  "kerala": {
    name: "Kerala",
    tagline: "God's Own Country",
    emoji: "🌴",
    color: "#2e7d32",
    cities: [
      {
        id: "munnar", name: "Munnar", featured: true,
        desc: "Rolling tea gardens and misty peaks deep in the Western Ghats",
        places: [
          { name: "Eravikulam National Park", type: "Nature",    dist: 0,  time: "3h" },
          { name: "Tea Museum",               type: "Cultural",  dist: 6,  time: "1.5h" },
          { name: "Mattupetty Dam",           type: "Nature",    dist: 13, time: "1h" },
          { name: "Kundala Lake",             type: "Nature",    dist: 20, time: "1h" },
          { name: "Anamudi Peak Trek",        type: "Adventure", dist: 15, time: "5h" },
        ]
      },
      {
        id: "alleppey", name: "Alleppey (Alappuzha)", featured: true,
        desc: "Venice of the East — houseboat cruises through tranquil backwaters",
        places: [
          { name: "Vembanad Lake Houseboat",  type: "Scenic",    dist: 0,  time: "3h" },
          { name: "Alleppey Beach",           type: "Beach",     dist: 3,  time: "1.5h" },
          { name: "Ambalapuzha Sri Krishna Temple", type: "Spiritual", dist: 14, time: "1h" },
          { name: "Krishnapuram Palace",      type: "Heritage",  dist: 46, time: "2h" },
        ]
      },
      {
        id: "wayanad", name: "Wayanad", featured: false,
        desc: "Coffee estates, ancient caves, bamboo forests and tribal culture",
        places: [
          { name: "Edakkal Caves",       type: "Heritage",  dist: 0,  time: "2h" },
          { name: "Chembra Peak Trek",   type: "Adventure", dist: 18, time: "5h" },
          { name: "Pookode Lake",        type: "Nature",    dist: 22, time: "1h" },
          { name: "Banasura Sagar Dam",  type: "Nature",    dist: 20, time: "1.5h" },
        ]
      }
    ]
  },

  "madhya-pradesh": {
    name: "Madhya Pradesh",
    tagline: "The Heart of India",
    emoji: "🐅",
    color: "#6a1b9a",
    cities: [
      {
        id: "khajuraho", name: "Khajuraho", featured: true,
        desc: "UNESCO World Heritage — medieval temples with exquisite sculpted friezes",
        places: [
          { name: "Western Temple Group",   type: "Heritage", dist: 0, time: "3h" },
          { name: "Eastern Temple Group",   type: "Heritage", dist: 2, time: "1.5h" },
          { name: "Southern Temple Group",  type: "Heritage", dist: 3, time: "1h" },
          { name: "Archaeological Museum",  type: "Cultural", dist: 1, time: "1h" },
          { name: "Raneh Falls",            type: "Nature",   dist: 20, time: "1.5h" },
        ]
      },
      {
        id: "bhopal", name: "Bhopal", featured: false,
        desc: "City of Lakes — Mughal mosques, tribal museums and scenic water bodies",
        places: [
          { name: "Upper Lake (Bada Talab)",    type: "Nature",   dist: 0,  time: "1.5h" },
          { name: "Taj-ul-Masajid",             type: "Heritage", dist: 5,  time: "1.5h" },
          { name: "Sanchi Stupa",               type: "Heritage", dist: 46, time: "2.5h" },
          { name: "Bhimbetka Rock Shelters",    type: "Heritage", dist: 46, time: "2h" },
          { name: "Van Vihar National Park",    type: "Nature",   dist: 3,  time: "2h" },
        ]
      },
      {
        id: "bandhavgarh", name: "Bandhavgarh", featured: true,
        desc: "Highest density of Bengal tigers in any national park in India",
        places: [
          { name: "Bandhavgarh National Park Safari", type: "Nature",    dist: 0, time: "4h" },
          { name: "Bandhavgarh Fort",                  type: "Heritage", dist: 5, time: "2h" },
          { name: "Shesh Shaiya Statue",               type: "Heritage", dist: 5, time: "1h" },
        ]
      }
    ]
  },

  "maharashtra": {
    name: "Maharashtra",
    tagline: "Gateway of India",
    emoji: "🌆",
    color: "#e65100",
    cities: [
      {
        id: "mumbai", name: "Mumbai", featured: true,
        desc: "The City of Dreams — Bollywood, colonial legacy & the Arabian Sea",
        places: [
          { name: "Gateway of India",            type: "Heritage",  dist: 0,  time: "1.5h" },
          { name: "Marine Drive",                type: "Scenic",    dist: 4,  time: "1.5h" },
          { name: "Elephanta Caves",             type: "Heritage",  dist: 12, time: "3h" },
          { name: "Chhatrapati Shivaji Terminus",type: "Heritage",  dist: 3,  time: "1h" },
          { name: "Juhu Beach",                  type: "Beach",     dist: 26, time: "1.5h" },
          { name: "Siddhivinayak Temple",        type: "Spiritual", dist: 8,  time: "1h" },
          { name: "Colaba Causeway Market",      type: "Cultural",  dist: 1,  time: "2h" },
        ]
      },
      {
        id: "pune", name: "Pune", featured: false,
        desc: "Oxford of the East — forts, culture, and a thriving café scene",
        places: [
          { name: "Shaniwar Wada",    type: "Heritage",  dist: 0,  time: "1.5h" },
          { name: "Aga Khan Palace",  type: "Heritage",  dist: 7,  time: "1.5h" },
          { name: "Sinhagad Fort",    type: "Adventure", dist: 30, time: "3h" },
          { name: "Osho Meditation Resort", type: "Spiritual", dist: 5, time: "2h" },
        ]
      },
      {
        id: "aurangabad", name: "Aurangabad", featured: true,
        desc: "Gateway to Ajanta & Ellora — UNESCO cave temples carved from solid rock",
        places: [
          { name: "Ajanta Caves",        type: "Heritage", dist: 100, time: "4h" },
          { name: "Ellora Caves",        type: "Heritage", dist: 30,  time: "4h" },
          { name: "Bibi Ka Maqbara",     type: "Heritage", dist: 5,   time: "1.5h" },
          { name: "Daulatabad Fort",     type: "Heritage", dist: 15,  time: "2h" },
        ]
      }
    ]
  },

  "manipur": {
    name: "Manipur",
    tagline: "Jewel of India",
    emoji: "💎",
    color: "#00695c",
    cities: [
      {
        id: "imphal", name: "Imphal", featured: false,
        desc: "Capital city with classical dance, unique floating lake and war cemeteries",
        places: [
          { name: "Loktak Lake & Floating Islands", type: "Nature",    dist: 0,  time: "3h" },
          { name: "Kangla Fort",                    type: "Heritage",  dist: 5,  time: "2h" },
          { name: "Ima Keithel (Women's Market)",   type: "Cultural",  dist: 4,  time: "1.5h" },
          { name: "Imphal War Cemetery",            type: "Heritage",  dist: 2,  time: "1h" },
          { name: "Keibul Lamjao National Park",    type: "Nature",    dist: 53, time: "3h" },
        ]
      }
    ]
  },

  "meghalaya": {
    name: "Meghalaya",
    tagline: "Abode of Clouds",
    emoji: "☁️",
    color: "#1565c0",
    cities: [
      {
        id: "shillong", name: "Shillong", featured: true,
        desc: "Scotland of the East — waterfalls, living root bridges and pine forests",
        places: [
          { name: "Elephant Falls",         type: "Nature",   dist: 0,  time: "1.5h" },
          { name: "Shillong Peak",          type: "Scenic",   dist: 10, time: "1.5h" },
          { name: "Don Bosco Museum",       type: "Cultural", dist: 5,  time: "2h" },
          { name: "Umiam Lake",             type: "Nature",   dist: 15, time: "1.5h" },
          { name: "Cherrapunji (Sohra)",    type: "Nature",   dist: 54, time: "3h" },
          { name: "Living Root Bridges",    type: "Nature",   dist: 70, time: "3h" },
        ]
      }
    ]
  },

  "mizoram": {
    name: "Mizoram",
    tagline: "Land of the Blue Mountains",
    emoji: "🗻",
    color: "#0277bd",
    cities: [
      {
        id: "aizawl", name: "Aizawl", featured: false,
        desc: "Hill city perched on a ridge with spectacular valley views",
        places: [
          { name: "Mizoram State Museum",  type: "Cultural", dist: 0,  time: "2h" },
          { name: "Durtlang Hills",        type: "Scenic",   dist: 8,  time: "1.5h" },
          { name: "Phawngpui (Blue Mountain)", type: "Nature", dist: 300, time: "5h" },
          { name: "Reiek Heritage Village",type: "Cultural", dist: 29, time: "2h" },
        ]
      }
    ]
  },

  "nagaland": {
    name: "Nagaland",
    tagline: "Land of Festivals",
    emoji: "🥁",
    color: "#bf360c",
    cities: [
      {
        id: "kohima", name: "Kohima", featured: true,
        desc: "WWII battlefield town surrounded by Naga tribal villages and forests",
        places: [
          { name: "Kohima War Cemetery",   type: "Heritage",  dist: 0,  time: "2h" },
          { name: "Hornbill Festival Grounds (Dec)", type: "Cultural", dist: 12, time: "4h" },
          { name: "Naga Heritage Village Kisama", type: "Cultural", dist: 12, time: "2.5h" },
          { name: "Dzukou Valley Trek",    type: "Adventure", dist: 30, time: "6h" },
        ]
      }
    ]
  },

  "odisha": {
    name: "Odisha",
    tagline: "Soul of Incredible India",
    emoji: "🎭",
    color: "#7b1fa2",
    cities: [
      {
        id: "puri", name: "Puri", featured: true,
        desc: "Sacred city of Jagannath — pilgrimage, golden beach and chariot festival",
        places: [
          { name: "Jagannath Temple",    type: "Spiritual", dist: 0,  time: "2h" },
          { name: "Puri Beach",          type: "Beach",     dist: 1,  time: "2h" },
          { name: "Konark Sun Temple",   type: "Heritage",  dist: 35, time: "2.5h" },
          { name: "Chilika Lake",        type: "Nature",    dist: 50, time: "3h" },
          { name: "Raghurajpur Village (Pattachitra)", type: "Cultural", dist: 14, time: "2h" },
        ]
      },
      {
        id: "bhubaneswar", name: "Bhubaneswar", featured: false,
        desc: "Temple City of India — over 700 ancient temples from the Kalinga era",
        places: [
          { name: "Lingaraj Temple",               type: "Spiritual", dist: 0,  time: "2h" },
          { name: "Udayagiri & Khandagiri Caves",  type: "Heritage",  dist: 8,  time: "2h" },
          { name: "Odisha State Museum",           type: "Cultural",  dist: 5,  time: "1.5h" },
          { name: "Nandankanan Zoo",               type: "Nature",    dist: 20, time: "3h" },
        ]
      }
    ]
  },

  "punjab": {
    name: "Punjab",
    tagline: "Land of Five Rivers",
    emoji: "🌾",
    color: "#f57f17",
    cities: [
      {
        id: "amritsar", name: "Amritsar", featured: true,
        desc: "Spiritual soul of Sikhism — the Golden Temple and living history of Partition",
        places: [
          { name: "Golden Temple (Harmandir Sahib)", type: "Spiritual", dist: 0,  time: "3h" },
          { name: "Jallianwala Bagh",               type: "Heritage",  dist: 1,  time: "1.5h" },
          { name: "Wagah Border Ceremony",          type: "Cultural",  dist: 30, time: "2h" },
          { name: "Partition Museum",               type: "Cultural",  dist: 1,  time: "1.5h" },
          { name: "Durgiana Temple",                type: "Spiritual", dist: 3,  time: "1h" },
          { name: "Langar at Golden Temple",        type: "Cultural",  dist: 0,  time: "1h" },
        ]
      }
    ]
  },

  "rajasthan": {
    name: "Rajasthan",
    tagline: "Land of Kings",
    emoji: "🏰",
    color: "#e65100",
    cities: [
      {
        id: "jaipur", name: "Jaipur", featured: true,
        desc: "The Pink City — majestic forts, opulent palaces and vibrant bazaars",
        places: [
          { name: "Amber Fort",      type: "Heritage", dist: 0,  time: "3h" },
          { name: "Hawa Mahal",      type: "Heritage", dist: 11, time: "1h" },
          { name: "City Palace",     type: "Heritage", dist: 12, time: "2h" },
          { name: "Jantar Mantar",   type: "Heritage", dist: 12, time: "1h" },
          { name: "Nahargarh Fort",  type: "Heritage", dist: 6,  time: "2h" },
          { name: "Jal Mahal",       type: "Scenic",   dist: 8,  time: "1h" },
          { name: "Johri Bazaar",    type: "Cultural", dist: 13, time: "1.5h" },
        ]
      },
      {
        id: "udaipur", name: "Udaipur", featured: true,
        desc: "City of Lakes — shimmering palaces reflected on placid waters",
        places: [
          { name: "City Palace Udaipur",    type: "Heritage", dist: 0, time: "3h" },
          { name: "Lake Pichola Boat Ride", type: "Scenic",   dist: 1, time: "2h" },
          { name: "Jag Mandir Island",      type: "Heritage", dist: 2, time: "1.5h" },
          { name: "Saheliyon Ki Bari",      type: "Nature",   dist: 3, time: "1h" },
          { name: "Fateh Sagar Lake",       type: "Scenic",   dist: 4, time: "1h" },
          { name: "Jagdish Temple",         type: "Spiritual",dist: 1, time: "1h" },
        ]
      },
      {
        id: "jodhpur", name: "Jodhpur", featured: false,
        desc: "The Blue City — dominated by the impregnable Mehrangarh Fort",
        places: [
          { name: "Mehrangarh Fort",       type: "Heritage", dist: 0,  time: "3h" },
          { name: "Jaswant Thada",         type: "Heritage", dist: 1,  time: "1h" },
          { name: "Umaid Bhawan Palace",   type: "Heritage", dist: 4,  time: "1.5h" },
          { name: "Mandore Garden",        type: "Nature",   dist: 9,  time: "1.5h" },
          { name: "Clock Tower Bazaar",    type: "Cultural", dist: 2,  time: "1.5h" },
        ]
      },
      {
        id: "jaisalmer", name: "Jaisalmer", featured: false,
        desc: "The Golden City — a living fort rising dramatically from the Thar Desert",
        places: [
          { name: "Jaisalmer Fort",      type: "Heritage",  dist: 0,  time: "3h" },
          { name: "Sam Sand Dunes",      type: "Adventure", dist: 42, time: "3h" },
          { name: "Patwon Ki Haveli",    type: "Heritage",  dist: 1,  time: "1h" },
          { name: "Gadisar Lake",        type: "Scenic",    dist: 2,  time: "1h" },
          { name: "Camel Safari",        type: "Adventure", dist: 5,  time: "2h" },
        ]
      }
    ]
  },

  "sikkim": {
    name: "Sikkim",
    tagline: "Land of Monasteries & Orchids",
    emoji: "🌺",
    color: "#004d40",
    cities: [
      {
        id: "gangtok", name: "Gangtok", featured: true,
        desc: "Hillside capital with views of Kanchenjunga and Tibetan Buddhist monasteries",
        places: [
          { name: "Rumtek Monastery",            type: "Spiritual", dist: 0,  time: "2h" },
          { name: "MG Road & Market",            type: "Cultural",  dist: 5,  time: "2h" },
          { name: "Tsomgo Lake (Changu Lake)",   type: "Nature",    dist: 40, time: "2h" },
          { name: "Banjhakri Falls",             type: "Nature",    dist: 8,  time: "1h" },
          { name: "Nathula Pass (Indo-China Border)", type: "Scenic", dist: 56, time: "2h" },
        ]
      }
    ]
  },

  "tamil-nadu": {
    name: "Tamil Nadu",
    tagline: "Land of Temples & Classical Arts",
    emoji: "🛕",
    color: "#b71c1c",
    cities: [
      {
        id: "madurai", name: "Madurai", featured: true,
        desc: "The Temple City — the awe-inspiring Meenakshi Amman stands at its heart",
        places: [
          { name: "Meenakshi Amman Temple",       type: "Spiritual", dist: 0,  time: "3h" },
          { name: "Thirumalai Nayakar Palace",    type: "Heritage",  dist: 1,  time: "1.5h" },
          { name: "Gandhi Memorial Museum",       type: "Cultural",  dist: 2,  time: "1.5h" },
          { name: "Alagar Kovil",                 type: "Spiritual", dist: 21, time: "1.5h" },
          { name: "Vandiyur Mariamman Teppakulam",type: "Scenic",    dist: 4,  time: "1h" },
        ]
      },
      {
        id: "ooty", name: "Ooty (Udhagamandalam)", featured: true,
        desc: "Queen of Hill Stations — Nilgiri tea gardens, lakes and the famous Toy Train",
        places: [
          { name: "Ooty Lake Boating",         type: "Nature",    dist: 0,  time: "1.5h" },
          { name: "Government Botanical Garden",type: "Nature",    dist: 1,  time: "2h" },
          { name: "Doddabetta Peak",            type: "Scenic",    dist: 9,  time: "1.5h" },
          { name: "Nilgiri Mountain Railway",   type: "Adventure", dist: 2,  time: "3h" },
          { name: "Pykara Lake & Falls",        type: "Nature",    dist: 21, time: "1.5h" },
        ]
      },
      {
        id: "mahabalipuram", name: "Mahabalipuram", featured: false,
        desc: "UNESCO shore temples and rock-cut Pallava monuments by the Bay of Bengal",
        places: [
          { name: "Shore Temple",               type: "Heritage", dist: 0,  time: "2h" },
          { name: "Five Rathas",                type: "Heritage", dist: 2,  time: "1.5h" },
          { name: "Arjuna's Penance (rock relief)", type: "Heritage", dist: 1, time: "1h" },
          { name: "Mahabalipuram Beach",        type: "Beach",    dist: 1,  time: "1.5h" },
        ]
      }
    ]
  },

  "telangana": {
    name: "Telangana",
    tagline: "Land of Pearls & Nizams",
    emoji: "💎",
    color: "#880e4f",
    cities: [
      {
        id: "hyderabad", name: "Hyderabad", featured: true,
        desc: "City of Nizams — Charminar, biryani, IT hubs and pearl markets",
        places: [
          { name: "Charminar",              type: "Heritage",  dist: 0,  time: "2h" },
          { name: "Golconda Fort",          type: "Heritage",  dist: 11, time: "2.5h" },
          { name: "Hussain Sagar Lake",     type: "Scenic",    dist: 6,  time: "1.5h" },
          { name: "Salar Jung Museum",      type: "Cultural",  dist: 3,  time: "2.5h" },
          { name: "Ramoji Film City",       type: "Cultural",  dist: 30, time: "5h" },
          { name: "Laad Bazaar (Pearl Market)", type: "Cultural", dist: 1, time: "2h" },
        ]
      }
    ]
  },

  "tripura": {
    name: "Tripura",
    tagline: "Land of Fourteen Gods",
    emoji: "🏛️",
    color: "#4a148c",
    cities: [
      {
        id: "agartala", name: "Agartala", featured: false,
        desc: "Capital city with royal palaces, bamboo landscapes and Bengali culture",
        places: [
          { name: "Ujjayanta Palace",      type: "Heritage",  dist: 0,  time: "2h" },
          { name: "Neermahal Water Palace",type: "Heritage",  dist: 53, time: "2h" },
          { name: "Tripura Sundari Temple",type: "Spiritual", dist: 55, time: "1.5h" },
          { name: "Sepahijala Wildlife Sanctuary", type: "Nature", dist: 25, time: "2h" },
        ]
      }
    ]
  },

  "uttar-pradesh": {
    name: "Uttar Pradesh",
    tagline: "Heart of India — Spirituality & Heritage",
    emoji: "🕌",
    color: "#827717",
    cities: [
      {
        id: "agra", name: "Agra", featured: true,
        desc: "The Taj City — home to one of the Seven Wonders of the World",
        places: [
          { name: "Taj Mahal",           type: "Heritage", dist: 0,  time: "3h" },
          { name: "Agra Fort",           type: "Heritage", dist: 2,  time: "2h" },
          { name: "Fatehpur Sikri",      type: "Heritage", dist: 40, time: "2.5h" },
          { name: "Mehtab Bagh",         type: "Scenic",   dist: 3,  time: "1h" },
          { name: "Itmad-ud-Daula",      type: "Heritage", dist: 6,  time: "1h" },
          { name: "Akbar's Tomb Sikandra",type: "Heritage",dist: 10, time: "1.5h" },
        ]
      },
      {
        id: "varanasi", name: "Varanasi", featured: true,
        desc: "The Eternal City — oldest continuously inhabited city on Earth, on the Ganges",
        places: [
          { name: "Dashashwamedh Ghat & Ganga Aarti", type: "Spiritual", dist: 0, time: "3h" },
          { name: "Kashi Vishwanath Temple",           type: "Spiritual", dist: 1, time: "2h" },
          { name: "Manikarnika Ghat",                  type: "Spiritual", dist: 1, time: "1h" },
          { name: "Sarnath",                           type: "Heritage",  dist: 13, time: "2.5h" },
          { name: "Ramnagar Fort",                     type: "Heritage",  dist: 14, time: "1.5h" },
          { name: "Boat Ride on the Ganges",           type: "Scenic",    dist: 0,  time: "1.5h" },
        ]
      },
      {
        id: "lucknow", name: "Lucknow", featured: false,
        desc: "City of Nawabs — Mughal architecture, Chikankari embroidery and tundey kebabs",
        places: [
          { name: "Bara Imambara",      type: "Heritage", dist: 0, time: "2h" },
          { name: "Chota Imambara",     type: "Heritage", dist: 1, time: "1h" },
          { name: "Residency Ruins",    type: "Heritage", dist: 2, time: "1.5h" },
          { name: "Hazratganj Market",  type: "Cultural", dist: 3, time: "2h" },
        ]
      }
    ]
  },

  "west-bengal": {
    name: "West Bengal",
    tagline: "Cultural Capital of India",
    emoji: "🎨",
    color: "#c62828",
    cities: [
      {
        id: "kolkata", name: "Kolkata", featured: true,
        desc: "City of Joy — Victoria Memorial, Howrah Bridge, art, literature and street food",
        places: [
          { name: "Victoria Memorial",          type: "Heritage",  dist: 0,  time: "2h" },
          { name: "Howrah Bridge",              type: "Heritage",  dist: 5,  time: "1h" },
          { name: "Dakshineswar Kali Temple",   type: "Spiritual", dist: 16, time: "2h" },
          { name: "Indian Museum",              type: "Cultural",  dist: 2,  time: "2h" },
          { name: "Kumartuli (Potter's Quarter)",type: "Cultural", dist: 6,  time: "1.5h" },
          { name: "Park Street Food Walk",      type: "Cultural",  dist: 1,  time: "2h" },
        ]
      },
      {
        id: "darjeeling", name: "Darjeeling", featured: true,
        desc: "Tea gardens, the Toy Train, and views of Kangchenjunga at dawn",
        places: [
          { name: "Tiger Hill (Sunrise View)",     type: "Scenic",    dist: 0,  time: "2h" },
          { name: "Batasia Loop",                  type: "Scenic",    dist: 5,  time: "1h" },
          { name: "Darjeeling Himalayan Railway",  type: "Adventure", dist: 6,  time: "3h" },
          { name: "Peace Pagoda",                  type: "Spiritual", dist: 3,  time: "1h" },
          { name: "Darjeeling Tea Garden Tour",    type: "Cultural",  dist: 8,  time: "2h" },
          { name: "Himalayan Mountaineering Institute", type: "Cultural", dist: 4, time: "2h" },
        ]
      }
    ]
  },

  "karnataka": {
    name: "Karnataka",
    tagline: "One State, Many Worlds",
    emoji: "🌿",
    color: "#1b5e20",
    cities: [
      {
        id: "bangalore", name: "Bengaluru", featured: true,
        desc: "Silicon Valley of India — lalbagh, craft beers, and cosmopolitan culture",
        places: [
          { name: "Lalbagh Botanical Garden", type: "Nature",   dist: 0,  time: "2h" },
          { name: "Cubbon Park",              type: "Nature",   dist: 5,  time: "1.5h" },
          { name: "Tipu Sultan Palace",       type: "Heritage", dist: 7,  time: "1.5h" },
          { name: "Bangalore Palace",         type: "Heritage", dist: 8,  time: "1.5h" },
          { name: "ISKCON Temple",            type: "Spiritual",dist: 12, time: "1h" },
        ]
      },
      {
        id: "mysore", name: "Mysuru (Mysore)", featured: true,
        desc: "The Palace City — opulent Wadiyar royal heritage and fragrant sandalwood",
        places: [
          { name: "Mysore Palace",          type: "Heritage",  dist: 0,  time: "2.5h" },
          { name: "Chamundeshwari Temple",  type: "Spiritual", dist: 13, time: "2h" },
          { name: "Brindavan Gardens",      type: "Nature",    dist: 20, time: "2h" },
          { name: "St. Philomena's Church", type: "Heritage",  dist: 1,  time: "1h" },
          { name: "Mysore Zoo",             type: "Nature",    dist: 2,  time: "2h" },
        ]
      },
      {
        id: "hampi", name: "Hampi", featured: true,
        desc: "UNESCO World Heritage — ruins of the Vijayanagara Empire among bouldered hills",
        places: [
          { name: "Virupaksha Temple",      type: "Spiritual", dist: 0,  time: "2h" },
          { name: "Vittala Temple & Stone Chariot", type: "Heritage", dist: 3, time: "2h" },
          { name: "Hampi Bazaar",           type: "Cultural",  dist: 1,  time: "1.5h" },
          { name: "Elephant Stables",       type: "Heritage",  dist: 5,  time: "1h" },
          { name: "Matanga Hill Sunrise",   type: "Scenic",    dist: 2,  time: "2h" },
        ]
      },
      {
        id: "coorg", name: "Coorg (Kodagu)", featured: false,
        desc: "Scotland of India — misty coffee estates, rivers and forest waterfalls",
        places: [
          { name: "Abbey Falls",          type: "Nature",    dist: 0,  time: "1.5h" },
          { name: "Raja's Seat",          type: "Scenic",    dist: 7,  time: "1h" },
          { name: "Dubare Elephant Camp", type: "Nature",    dist: 35, time: "2.5h" },
          { name: "Talakaveri",           type: "Spiritual", dist: 48, time: "2h" },
        ]
      }
    ]
  },

  // Union Territories & remaining states
  "andaman-nicobar": {
    name: "Andaman & Nicobar Islands",
    tagline: "Emerald Islands of the Bay of Bengal",
    emoji: "🏝️",
    color: "#006064",
    cities: [
      {
        id: "port-blair", name: "Port Blair", featured: true,
        desc: "Gateway to the Andamans — history, beaches and diving paradise",
        places: [
          { name: "Cellular Jail (Kala Pani)",   type: "Heritage",  dist: 0,  time: "2.5h" },
          { name: "Ross Island",                 type: "Heritage",  dist: 3,  time: "2h" },
          { name: "Radhanagar Beach (Havelock)", type: "Beach",     dist: 55, time: "3h" },
          { name: "North Bay Island (Coral Reef)",type: "Nature",   dist: 8,  time: "2h" },
          { name: "Jolly Buoy Island",           type: "Nature",    dist: 35, time: "3h" },
        ]
      }
    ]
  },

  "chandigarh": {
    name: "Chandigarh",
    tagline: "The City Beautiful",
    emoji: "🌹",
    color: "#1565c0",
    cities: [
      {
        id: "chandigarh-city", name: "Chandigarh", featured: false,
        desc: "Le Corbusier's masterpiece — India's most planned and cleanest city",
        places: [
          { name: "Rock Garden",          type: "Cultural",  dist: 0,  time: "2h" },
          { name: "Sukhna Lake",          type: "Nature",    dist: 3,  time: "1.5h" },
          { name: "Rose Garden (Zakir Hussain)", type: "Nature", dist: 5, time: "1h" },
          { name: "Capitol Complex (Le Corbusier)", type: "Heritage", dist: 4, time: "1.5h" },
        ]
      }
    ]
  },

  "delhi": {
    name: "Delhi",
    tagline: "Capital of a Thousand Years",
    emoji: "🏛️",
    color: "#c62828",
    cities: [
      {
        id: "new-delhi", name: "New Delhi", featured: true,
        desc: "Lutyens' imperial capital — Rajpath, India Gate and grand ministerial buildings",
        places: [
          { name: "India Gate",                  type: "Heritage",  dist: 0,  time: "1.5h" },
          { name: "Rashtrapati Bhavan",          type: "Heritage",  dist: 2,  time: "1.5h" },
          { name: "Humayun's Tomb",              type: "Heritage",  dist: 6,  time: "2h" },
          { name: "Qutub Minar",                 type: "Heritage",  dist: 14, time: "2h" },
          { name: "Lotus Temple",                type: "Spiritual", dist: 10, time: "1h" },
          { name: "National Museum",             type: "Cultural",  dist: 3,  time: "2.5h" },
        ]
      },
      {
        id: "old-delhi", name: "Old Delhi (Shahjahanabad)", featured: true,
        desc: "Mughal Delhi — labyrinthine lanes, Jama Masjid, Red Fort and Chandni Chowk",
        places: [
          { name: "Red Fort (Lal Qila)",    type: "Heritage",  dist: 0, time: "2.5h" },
          { name: "Jama Masjid",            type: "Heritage",  dist: 1, time: "1.5h" },
          { name: "Chandni Chowk Market",   type: "Cultural",  dist: 1, time: "2h" },
          { name: "Raj Ghat (Gandhi Memorial)", type: "Heritage", dist: 4, time: "1h" },
          { name: "Paranthe Wali Gali",     type: "Cultural",  dist: 1, time: "1h" },
        ]
      }
    ]
  },

  "dadra-nagar-haveli": {
    name: "Dadra, Nagar Haveli & Daman Diu",
    tagline: "Coastal Serenity & Portuguese Heritage",
    emoji: "⚓",
    color: "#0277bd",
    cities: [
      {
        id: "daman-diu", name: "Daman & Diu", featured: false,
        desc: "Quiet beach escapes with Portuguese forts and colonial churches",
        places: [
          { name: "Diu Fort",            type: "Heritage", dist: 0,  time: "2h" },
          { name: "Naida Caves",         type: "Nature",   dist: 4,  time: "1h" },
          { name: "Nagoa Beach",         type: "Beach",    dist: 8,  time: "2h" },
          { name: "St. Paul's Church",   type: "Heritage", dist: 3,  time: "1h" },
        ]
      }
    ]
  },

  "lakshadweep": {
    name: "Lakshadweep",
    tagline: "Coral Islands of the Arabian Sea",
    emoji: "🐠",
    color: "#006064",
    cities: [
      {
        id: "kavaratti", name: "Kavaratti & Agatti", featured: false,
        desc: "Pristine coral atolls with crystal-clear lagoons and rich marine life",
        places: [
          { name: "Agatti Beach & Lagoon",   type: "Beach",    dist: 0,  time: "3h" },
          { name: "Kavaratti Lagoon",        type: "Nature",   dist: 56, time: "2h" },
          { name: "Bangaram Atoll (Snorkelling)", type: "Adventure", dist: 10, time: "3h" },
          { name: "Ujra Mosque",             type: "Spiritual",dist: 55, time: "1h" },
        ]
      }
    ]
  },

  "puducherry": {
    name: "Puducherry",
    tagline: "The French Riviera of the East",
    emoji: "🥐",
    color: "#4a148c",
    cities: [
      {
        id: "pondicherry", name: "Pondicherry", featured: false,
        desc: "French colonial quarter, Auroville, beachside cafés and Aurobindo Ashram",
        places: [
          { name: "Aurobindo Ashram",      type: "Spiritual", dist: 0,  time: "2h" },
          { name: "French Quarter (White Town)", type: "Cultural", dist: 1, time: "2h" },
          { name: "Auroville",             type: "Spiritual", dist: 10, time: "2.5h" },
          { name: "Promenade Beach",       type: "Beach",     dist: 1,  time: "1.5h" },
          { name: "Paradise Beach",        type: "Beach",     dist: 8,  time: "2h" },
        ]
      }
    ]
  },

  "ladakh": {
    name: "Ladakh",
    tagline: "The Land of High Passes",
    emoji: "🏔️",
    color: "#37474f",
    cities: [
      {
        id: "leh", name: "Leh", featured: true,
        desc: "High-altitude desert capital with ancient monasteries and stark mountain beauty",
        places: [
          { name: "Pangong Tso Lake",        type: "Scenic",    dist: 160, time: "4h" },
          { name: "Thiksey Monastery",       type: "Spiritual", dist: 19,  time: "2h" },
          { name: "Diskit Monastery (Nubra)",type: "Spiritual", dist: 120, time: "2h" },
          { name: "Magnetic Hill",           type: "Scenic",    dist: 30,  time: "1h" },
          { name: "Leh Palace",              type: "Heritage",  dist: 2,   time: "1.5h" },
          { name: "Khardung La Pass",        type: "Adventure", dist: 40,  time: "2h" },
        ]
      }
    ]
  },

  "jharkhand": {
    name: "Jharkhand",
    tagline: "Land of Forests & Waterfalls",
    emoji: "🌊",
    color: "#1b5e20",
    cities: [
      {
        id: "ranchi", name: "Ranchi Region", featured: false,
        desc: "City of waterfalls — lush plateaus and tribal heritage",
        places: [
          { name: "Hundru Falls",         type: "Nature",   dist: 0,  time: "2h" },
          { name: "Dassam Falls",         type: "Nature",   dist: 34, time: "1.5h" },
          { name: "Betla National Park",  type: "Nature",   dist: 140,time: "4h" },
          { name: "Tagore Hill",          type: "Cultural", dist: 10, time: "1h" },
        ]
      }
    ]
  }
};

// Map the card names in your HTML to our state keys
const STATE_SLUG_MAP = {
  "Andhra Pradesh": "andhra-pradesh",
  "Arunachal Pradesh": "arunachal-pradesh",
  "Assam": "assam",
  "Bihar": "bihar",
  "Chhattisgarh": "chhattisgarh",
  "Goa": "goa",
  "Gujarat": "gujarat",
  "Haryana": "haryana",
  "Himachal Pradesh": "himachal-pradesh",
  "Himachal Pradesh ": "himachal-pradesh",
  "Jammu & Kashmir": "jammu-kashmir",
  "Jammu and Kashmir": "jammu-kashmir",
  "Jharkhand": "jharkhand",
  "Karnataka": "karnataka",
  "Kerala": "kerala",
  "Madhya Pradesh": "madhya-pradesh",
  "Maharashtra": "maharashtra",
  "Manipur": "manipur",
  "Meghalaya": "meghalaya",
  "Mizoram": "mizoram",
  "Nagaland": "nagaland",
  "Odisha": "odisha",
  "Punjab": "punjab",
  "Rajasthan": "rajasthan",
  "Sikkim": "sikkim",
  "Tamil Nadu": "tamil-nadu",
  "Telangana": "telangana",
  "Tripura": "tripura",
  "Uttar Pradesh": "uttar-pradesh",
  "Uttarakhand": "uttarakhand",
  "West Bengal": "west-bengal",
  "Andaman and Nicobar Islands": "andaman-nicobar",
  "Chandigarh": "chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu": "dadra-nagar-haveli",
  "Lakshadweep": "lakshadweep",
  "Delhi": "delhi",
  "Puducherry": "puducherry",
  "Ladakh": "ladakh",
};