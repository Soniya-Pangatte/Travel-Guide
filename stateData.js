// stateData.js — Comprehensive data for all Indian states and their famous places

const STATES = {
  "andhra-pradesh": {
    name: "Andhra Pradesh",
    emoji: "🏛️",
    tagline: "Land of Temples and Beaches",
    color: "#FF6B35",
    cities: [
      {
        id: "tirupati",
        name: "Tirupati",
        desc: "Spiritual capital with the famous Tirupati Balaji Temple",
        featured: true,
        places: [
          { name: "Tirupati Balaji Temple", type: "Spiritual", time: "3h", dist: 0, rating: 4.8 },
          { name: "Sri Venkateswara National Park", type: "Nature", time: "2h", dist: 5, rating: 4.2 },
          { name: "Kapila Theertham", type: "Spiritual", time: "1h", dist: 8, rating: 4.5 },
          { name: "Talakona Waterfall", type: "Nature", time: "2h", dist: 15, rating: 4.3 }
        ]
      },
      {
        id: "visakhapatnam",
        name: "Visakhapatnam",
        desc: "City of Destiny with beautiful beaches and hills",
        featured: true,
        places: [
          { name: "RK Beach", type: "Beach", time: "2h", dist: 0 },
          { name: "Kailasagiri", type: "Scenic", time: "1.5h", dist: 8 },
          { name: "Araku Valley", type: "Nature", time: "4h", dist: 110 },
          { name: "Borra Caves", type: "Adventure", time: "2h", dist: 85 },
          { name: "INS Kursura Submarine Museum", type: "Heritage", time: "1h", dist: 12 }
        ]
      },
      {
        id: "amaravati",
        name: "Amaravati",
        desc: "Capital city with ancient Buddhist heritage",
        featured: false,
        places: [
          { name: "Amaravati Stupa", type: "Heritage", time: "2h", dist: 0 },
          { name: "Undavalli Caves", type: "Heritage", time: "1.5h", dist: 15 },
          { name: "Prakasam Barrage", type: "Scenic", time: "1h", dist: 8 }
        ]
      }
    ]
  },
  "arunachal-pradesh": {
    name: "Arunachal Pradesh",
    emoji: "🏔️",
    tagline: "Land of the Rising Sun",
    color: "#2E8B57",
    cities: [
      {
        id: "tawang",
        name: "Tawang",
        desc: "Home to the magnificent Tawang Monastery",
        featured: true,
        places: [
          { name: "Tawang Monastery", type: "Spiritual", time: "2h", dist: 0 },
          { name: "Tawang War Memorial", type: "Heritage", time: "1h", dist: 2 },
          { name: "Pangong Tso Lake", type: "Nature", time: "3h", dist: 45 },
          { name: "Sela Pass", type: "Scenic", time: "1.5h", dist: 35 }
        ]
      },
      {
        id: "itanagar",
        name: "Itanagar",
        desc: "Capital city with tribal culture and museums",
        featured: false,
        places: [
          { name: "Itanagar Wildlife Sanctuary", type: "Nature", time: "3h", dist: 0 },
          { name: "Gekar Sinyi", type: "Cultural", time: "1h", dist: 5 },
          { name: "Jawaharlal Nehru Museum", type: "Heritage", time: "1.5h", dist: 2 }
        ]
      }
    ]
  },
  "assam": {
    name: "Assam",
    emoji: "🐘",
    tagline: "Gateway to Northeast India",
    color: "#8B4513",
    cities: [
      {
        id: "guwahati",
        name: "Guwahati",
        desc: "Gateway to Assam with ancient temples and river views",
        featured: true,
        places: [
          { name: "Kamakhya Temple", type: "Spiritual", time: "2h", dist: 0 },
          { name: "Umananda Temple", type: "Spiritual", time: "1.5h", dist: 8 },
          { name: "Srimanta Sankardev Kalakshetra", type: "Cultural", time: "2h", dist: 12 },
          { name: "Assam State Museum", type: "Heritage", time: "1.5h", dist: 5 }
        ]
      },
      {
        id: "kaziranga",
        name: "Kaziranga National Park",
        desc: "UNESCO World Heritage Site famous for one-horned rhinoceros",
        featured: true,
        places: [
          { name: "Kaziranga National Park", type: "Nature", time: "6h", dist: 0 },
          { name: "Central Range", type: "Nature", time: "4h", dist: 5 },
          { name: "Western Range", type: "Nature", time: "4h", dist: 8 },
          { name: "Eastern Range", type: "Nature", time: "4h", dist: 12 }
        ]
      },
      {
        id: "tezpur",
        name: "Tezpur",
        desc: "Ancient city with historical significance",
        featured: false,
        places: [
          { name: "Chitralekha Udyan", type: "Scenic", time: "1.5h", dist: 0 },
          { name: "Agnigarh Hill", type: "Heritage", time: "1h", dist: 3 },
          { name: "Cole Park", type: "Nature", time: "1h", dist: 2 }
        ]
      }
    ]
  },
  "bihar": {
    name: "Bihar",
    emoji: "📚",
    tagline: "Land of Ancient Wisdom",
    color: "#DC143C",
    cities: [
      {
        id: "bodh-gaya",
        name: "Bodh Gaya",
        desc: "Sacred site where Buddha attained enlightenment",
        featured: true,
        places: [
          { name: "Mahabodhi Temple", type: "Spiritual", time: "2h", dist: 0 },
          { name: "Bodhi Tree", type: "Spiritual", time: "1h", dist: 0.5 },
          { name: "Great Buddha Statue", type: "Spiritual", time: "1h", dist: 1 },
          { name: "Archaeological Museum", type: "Heritage", time: "1.5h", dist: 2 }
        ]
      },
      {
        id: "nalanda",
        name: "Nalanda",
        desc: "Ancient university and UNESCO World Heritage Site",
        featured: true,
        places: [
          { name: "Nalanda University Ruins", type: "Heritage", time: "3h", dist: 0 },
          { name: "Hiuen Tsang Memorial Hall", type: "Heritage", time: "1h", dist: 1 },
          { name: "Nalanda Archaeological Museum", type: "Heritage", time: "1.5h", dist: 0.5 }
        ]
      },
      {
        id: "patna",
        name: "Patna",
        desc: "Capital city with rich history and culture",
        featured: false,
        places: [
          { name: "Golghar", type: "Heritage", time: "1h", dist: 0 },
          { name: "Patna Museum", type: "Heritage", time: "2h", dist: 2 },
          { name: "Takht Sri Patna Sahib", type: "Spiritual", time: "1.5h", dist: 5 }
        ]
      }
    ]
  },
  "chhattisgarh": {
    name: "Chhattisgarh",
    emoji: "🌳",
    tagline: "Rice Bowl of India",
    color: "#228B22",
    cities: [
      {
        id: "raipur",
        name: "Raipur",
        desc: "Capital city with modern amenities and nearby attractions",
        featured: false,
        places: [
          { name: "Swami Vivekananda Airport View Tower", type: "Scenic", time: "1h", dist: 0 },
          { name: "Mahant Ghasidas Memorial Museum", type: "Heritage", time: "1.5h", dist: 5 },
          { name: "Nandan Van Zoo", type: "Nature", time: "2h", dist: 8 }
        ]
      },
      {
        id: "bastar",
        name: "Bastar",
        desc: "Tribal heartland with rich cultural heritage",
        featured: true,
        places: [
          { name: "Chitrakote Falls", type: "Nature", time: "3h", dist: 0 },
          { name: "Kanger Valley National Park", type: "Nature", time: "4h", dist: 35 },
          { name: "Anthropological Museum", type: "Cultural", time: "1.5h", dist: 2 },
          { name: "Danteshwari Temple", type: "Spiritual", time: "1h", dist: 5 }
        ]
      }
    ]
  },
  "goa": {
    name: "Goa",
    emoji: "🏖️",
    tagline: "Pearl of the Orient",
    color: "#FFD700",
    cities: [
      {
        id: "panaji",
        name: "Panaji",
        desc: "Capital city with Portuguese architecture",
        featured: false,
        places: [
          { name: "Church of Our Lady of Immaculate Conception", type: "Spiritual", time: "1h", dist: 0 },
          { name: "Secretariat Building", type: "Heritage", time: "0.5h", dist: 1 },
          { name: "Goa State Museum", type: "Heritage", time: "1.5h", dist: 2 }
        ]
      },
      {
        id: "north-goa",
        name: "North Goa",
        desc: "Famous beaches and vibrant nightlife",
        featured: true,
        places: [
          { name: "Calangute Beach", type: "Beach", time: "3h", dist: 0 },
          { name: "Baga Beach", type: "Beach", time: "3h", dist: 5 },
          { name: "Anjuna Beach", type: "Beach", time: "2h", dist: 12 },
          { name: "Fort Aguada", type: "Heritage", time: "1.5h", dist: 8 },
          { name: "Chapora Fort", type: "Heritage", time: "1h", dist: 15 }
        ]
      },
      {
        id: "south-goa",
        name: "South Goa",
        desc: "Serene beaches and historical forts",
        featured: true,
        places: [
          { name: "Colva Beach", type: "Beach", time: "3h", dist: 0 },
          { name: "Benaulim Beach", type: "Beach", time: "2h", dist: 8 },
          { name: "Palolem Beach", type: "Beach", time: "3h", dist: 25 },
          { name: "Basilica of Bom Jesus", type: "Spiritual", time: "1.5h", dist: 12 },
          { name: "Aguada Fort", type: "Heritage", time: "1h", dist: 18 }
        ]
      }
    ]
  },
  "gujarat": {
    name: "Gujarat",
    emoji: "🦁",
    tagline: "Land of the Lion",
    color: "#FF4500",
    cities: [
      {
        id: "ahmedabad",
        name: "Ahmedabad",
        desc: "Manchester of India with rich textile heritage",
        featured: true,
        places: [
          { name: "Sabarmati Ashram", type: "Heritage", time: "2h", dist: 0 },
          { name: "Sidi Saiyyed Mosque", type: "Spiritual", time: "1h", dist: 3 },
          { name: "Hutheesing Jain Temple", type: "Spiritual", time: "1h", dist: 2 },
          { name: "Kankaria Lake", type: "Scenic", time: "2h", dist: 5 },
          { name: "Calico Museum of Textiles", type: "Cultural", time: "1.5h", dist: 4 }
        ]
      },
      {
        id: "vadodara",
        name: "Vadodara",
        desc: "Cultural capital with palaces and museums",
        featured: false,
        places: [
          { name: "Laxmi Vilas Palace", type: "Heritage", time: "2h", dist: 0 },
          { name: "Sayaji Baug", type: "Nature", time: "2h", dist: 2 },
          { name: "Baroda Museum", type: "Heritage", time: "2h", dist: 1 }
        ]
      },
      {
        id: "somanath",
        name: "Somanath",
        desc: "Home to the first Jyotirlinga",
        featured: true,
        places: [
          { name: "Somnath Temple", type: "Spiritual", time: "2h", dist: 0 },
          { name: "Bhalka Tirtha", type: "Spiritual", time: "1h", dist: 2 },
          { name: "Triveni Sangam", type: "Spiritual", time: "1.5h", dist: 1 }
        ]
      }
    ]
  },
  "haryana": {
    name: "Haryana",
    emoji: "🌾",
    tagline: "Land of Warriors",
    color: "#32CD32",
    cities: [
      {
        id: "gurgaon",
        name: "Gurgaon",
        desc: "Modern city with shopping and entertainment",
        featured: false,
        places: [
          { name: "Kingdom of Dreams", type: "Cultural", time: "3h", dist: 0 },
          { name: "DLF Cyber City", type: "Scenic", time: "1h", dist: 5 },
          { name: "Sultanpur National Park", type: "Nature", time: "2h", dist: 12 }
        ]
      },
      {
        id: "kurukshetra",
        name: "Kurukshetra",
        desc: "Land of Mahabharata with sacred sites",
        featured: true,
        places: [
          { name: "Kurukshetra Panorama and Science Centre", type: "Heritage", time: "2h", dist: 0 },
          { name: "Bhishma Kund", type: "Spiritual", time: "1h", dist: 3 },
          { name: "Brahma Sarovar", type: "Spiritual", time: "1.5h", dist: 2 },
          { name: "Jyotisar", type: "Spiritual", time: "1h", dist: 5 }
        ]
      }
    ]
  },
  "himachal-pradesh": {
    name: "Himachal Pradesh",
    emoji: "🏔️",
    tagline: "Dev Bhumi - Land of Gods",
    color: "#00CED1",
    cities: [
      {
        id: "shimla",
        name: "Shimla",
        desc: "Queen of Hills with colonial architecture",
        featured: true,
        places: [
          { name: "Mall Road", type: "Scenic", time: "2h", dist: 0 },
          { name: "Jakhu Temple", type: "Spiritual", time: "1.5h", dist: 3 },
          { name: "Christ Church", type: "Heritage", time: "1h", dist: 1 },
          { name: "Summer Hill", type: "Scenic", time: "1h", dist: 2 },
          { name: "Annandale", type: "Nature", time: "2h", dist: 4 }
        ]
      },
      {
        id: "manali",
        name: "Manali",
        desc: "Adventure capital with stunning valleys",
        featured: true,
        places: [
          { name: "Hadimba Temple", type: "Spiritual", time: "1h", dist: 0 },
          { name: "Vashisht Hot Springs", type: "Nature", time: "1.5h", dist: 3 },
          { name: "Solang Valley", type: "Adventure", time: "4h", dist: 12 },
          { name: "Rohtang Pass", type: "Scenic", time: "6h", dist: 51 },
          { name: "Manu Temple", type: "Spiritual", time: "1h", dist: 2 }
        ]
      },
      {
        id: "dharamshala",
        name: "Dharamshala",
        desc: "Home to Dalai Lama and Tibetan culture",
        featured: true,
        places: [
          { name: "McLeod Ganj", type: "Cultural", time: "3h", dist: 0 },
          { name: "Tsuglagkhang Complex", type: "Spiritual", time: "2h", dist: 1 },
          { name: "Bhagsu Temple", type: "Spiritual", time: "1h", dist: 2 },
          { name: "Dal Lake", type: "Nature", time: "2h", dist: 3 },
          { name: "Triund Hill", type: "Adventure", time: "4h", dist: 8 }
        ]
      }
    ]
  },
  "jammu-kashmir": {
    name: "Jammu & Kashmir",
    emoji: "🌸",
    tagline: "Paradise on Earth",
    color: "#9370DB",
    cities: [
      {
        id: "srinagar",
        name: "Srinagar",
        desc: "City of lakes and gardens",
        featured: true,
        places: [
          { name: "Dal Lake", type: "Nature", time: "3h", dist: 0 },
          { name: "Shalimar Bagh", type: "Scenic", time: "2h", dist: 12 },
          { name: "Nishat Bagh", type: "Scenic", time: "1.5h", dist: 10 },
          { name: "Hazratbal Shrine", type: "Spiritual", time: "1h", dist: 8 },
          { name: "Pari Mahal", type: "Heritage", time: "1.5h", dist: 6 }
        ]
      },
      {
        id: "gulmarg",
        name: "Gulmarg",
        desc: "Meadow of flowers with skiing facilities",
        featured: true,
        places: [
          { name: "Gulmarg Gondola", type: "Adventure", time: "4h", dist: 0 },
          { name: "Alpather Lake", type: "Nature", time: "3h", dist: 12 },
          { name: "St. Mary Church", type: "Heritage", time: "1h", dist: 2 },
          { name: "Kongdoori Glacier", type: "Adventure", time: "5h", dist: 8 }
        ]
      },
      {
        id: "leh",
        name: "Leh",
        desc: "Cold desert with ancient monasteries",
        featured: true,
        places: [
          { name: "Pangong Tso Lake", type: "Nature", time: "6h", dist: 0 },
          { name: "Thiksey Monastery", type: "Spiritual", time: "2h", dist: 18 },
          { name: "Hemis Monastery", type: "Spiritual", time: "2h", dist: 45 },
          { name: "Leh Palace", type: "Heritage", time: "1.5h", dist: 2 },
          { name: "Shanti Stupa", type: "Spiritual", time: "1h", dist: 4 }
        ]
      }
    ]
  },
  "jharkhand": {
    name: "Jharkhand",
    emoji: "⛰️",
    tagline: "Land of Forests",
    color: "#8B4513",
    cities: [
      {
        id: "ranchi",
        name: "Ranchi",
        desc: "Capital city with lakes and parks",
        featured: false,
        places: [
          { name: "Jonha Falls", type: "Nature", time: "2h", dist: 0 },
          { name: "Pahari Mandir", type: "Spiritual", time: "1h", dist: 5 },
          { name: "Tagore Hill", type: "Scenic", time: "1.5h", dist: 3 }
        ]
      },
      {
        id: "jamshedpur",
        name: "Jamshedpur",
        desc: "Steel city with Tata heritage",
        featured: false,
        places: [
          { name: "Jubilee Park", type: "Nature", time: "2h", dist: 0 },
          { name: "Tata Steel Zoological Park", type: "Nature", time: "2h", dist: 5 },
          { name: "Dimna Lake", type: "Nature", time: "1.5h", dist: 8 }
        ]
      }
    ]
  },
  "karnataka": {
    name: "Karnataka",
    emoji: "🏰",
    tagline: "One State Many Worlds",
    color: "#FF6347",
    cities: [
      {
        id: "bangalore",
        name: "Bangalore",
        desc: "Silicon Valley of India with gardens and palaces",
        featured: true,
        places: [
          { name: "Lalbagh Botanical Garden", type: "Nature", time: "2h", dist: 0 },
          { name: "Bangalore Palace", type: "Heritage", time: "1.5h", dist: 5 },
          { name: "Vidhana Soudha", type: "Heritage", time: "1h", dist: 2 },
          { name: "Cubbon Park", type: "Nature", time: "2h", dist: 3 },
          { name: "ISKCON Temple", type: "Spiritual", time: "1.5h", dist: 8 }
        ]
      },
      {
        id: "mysore",
        name: "Mysore",
        desc: "City of palaces and sandalwood",
        featured: true,
        places: [
          { name: "Mysore Palace", type: "Heritage", time: "2h", dist: 0 },
          { name: "Chamundi Hill", type: "Spiritual", time: "2h", dist: 13 },
          { name: "Brindavan Gardens", type: "Nature", time: "1.5h", dist: 18 },
          { name: "St. Philomena's Church", type: "Spiritual", time: "1h", dist: 2 },
          { name: "Jaganmohan Palace", type: "Heritage", time: "1h", dist: 1 }
        ]
      },
      {
        id: "hampi",
        name: "Hampi",
        desc: "UNESCO site with ancient Vijayanagara ruins",
        featured: true,
        places: [
          { name: "Virupaksha Temple", type: "Spiritual", time: "2h", dist: 0 },
          { name: "Vittala Temple", type: "Heritage", time: "2h", dist: 3 },
          { name: "Hampi Bazaar", type: "Cultural", time: "1.5h", dist: 1 },
          { name: "Matanga Hill", type: "Scenic", time: "1h", dist: 2 },
          { name: "Anjanadri Hill", type: "Spiritual", time: "2h", dist: 4 }
        ]
      }
    ]
  },
  "kerala": {
    name: "Kerala",
    emoji: "🌴",
    tagline: "God's Own Country",
    color: "#228B22",
    cities: [
      {
        id: "kochi",
        name: "Kochi",
        desc: "Queen of Arabian Sea with Chinese fishing nets",
        featured: true,
        places: [
          { name: "Chinese Fishing Nets", type: "Cultural", time: "1.5h", dist: 0 },
          { name: "Dutch Cemetery", type: "Heritage", time: "1h", dist: 3 },
          { name: "Maritime Museum", type: "Heritage", time: "1.5h", dist: 5 },
          { name: "Indo-Portuguese Museum", type: "Heritage", time: "1h", dist: 2 },
          { name: "David Hall Gallery", type: "Cultural", time: "1h", dist: 1 }
        ]
      },
      {
        id: "munnar",
        name: "Munnar",
        desc: "Hill station with tea plantations",
        featured: true,
        places: [
          { name: "Eravikulam National Park", type: "Nature", time: "3h", dist: 0 },
          { name: "Tea Plantations", type: "Scenic", time: "2h", dist: 5 },
          { name: "Mattupetty Dam", type: "Scenic", time: "1.5h", dist: 12 },
          { name: "Lockhart Gap", type: "Scenic", time: "1h", dist: 8 },
          { name: "Echo Point", type: "Scenic", time: "1h", dist: 15 }
        ]
      },
      {
        id: "alleppey",
        name: "Alleppey",
        desc: "Venice of the East with backwater cruises",
        featured: true,
        places: [
          { name: "Backwater Cruise", type: "Scenic", time: "6h", dist: 0 },
          { name: "Alleppey Beach", type: "Beach", time: "2h", dist: 2 },
          { name: "Marari Beach", type: "Beach", time: "2h", dist: 8 },
          { name: "Kuttanad", type: "Nature", time: "3h", dist: 15 },
          { name: "Pathiramanal Island", type: "Nature", time: "2h", dist: 12 }
        ]
      }
    ]
  },
  "madhya-pradesh": {
    name: "Madhya Pradesh",
    emoji: "🦁",
    tagline: "Heart of India",
    color: "#8B0000",
    cities: [
      {
        id: "bhopal",
        name: "Bhopal",
        desc: "City of Lakes with Mughal architecture",
        featured: false,
        places: [
          { name: "Upper Lake", type: "Nature", time: "2h", dist: 0 },
          { name: "Lower Lake", type: "Nature", time: "1.5h", dist: 3 },
          { name: "Taj-ul-Masajid", type: "Spiritual", time: "1h", dist: 5 },
          { name: "Bhopal Museum", type: "Heritage", time: "2h", dist: 2 }
        ]
      },
      {
        id: "khajuraho",
        name: "Khajuraho",
        desc: "UNESCO site with erotic temple sculptures",
        featured: true,
        places: [
          { name: "Western Group of Temples", type: "Heritage", time: "3h", dist: 0 },
          { name: "Eastern Group of Temples", type: "Heritage", time: "2h", dist: 5 },
          { name: "Southern Group of Temples", type: "Heritage", time: "2h", dist: 8 },
          { name: "Archaeological Museum", type: "Heritage", time: "1.5h", dist: 1 },
          { name: "Light & Sound Show", type: "Cultural", time: "1h", dist: 0 }
        ]
      },
      {
        id: "ujjain",
        name: "Ujjain",
        desc: "City of Temples and Mahakaleshwar",
        featured: true,
        places: [
          { name: "Mahakaleshwar Temple", type: "Spiritual", time: "2h", dist: 0 },
          { name: "Ram Ghat", type: "Spiritual", time: "1h", dist: 1 },
          { name: "Kal Bhairav Temple", type: "Spiritual", time: "1h", dist: 2 },
          { name: "Bhartrihari Caves", type: "Heritage", time: "1.5h", dist: 3 },
          { name: "Vedh Shala", type: "Heritage", time: "1h", dist: 4 }
        ]
      }
    ]
  },
  "maharashtra": {
    name: "Maharashtra",
    emoji: "🌆",
    tagline: "Land of Shivaji",
    color: "#FF4500",
    cities: [
      {
        id: "mumbai",
        name: "Mumbai",
        desc: "City of Dreams with Bollywood and beaches",
        featured: true,
        places: [
          { name: "Gateway of India", type: "Heritage", time: "1h", dist: 0 },
          { name: "Marine Drive", type: "Scenic", time: "2h", dist: 2 },
          { name: "Elephanta Caves", type: "Heritage", time: "3h", dist: 10 },
          { name: "Chhatrapati Shivaji Terminus", type: "Heritage", time: "1h", dist: 5 },
          { name: "Juhu Beach", type: "Beach", time: "2h", dist: 18 },
          { name: "Siddhivinayak Temple", type: "Spiritual", time: "1.5h", dist: 8 }
        ]
      },
      {
        id: "pune",
        name: "Pune",
        desc: "Oxford of the East with historical forts",
        featured: true,
        places: [
          { name: "Shaniwar Wada", type: "Heritage", time: "1.5h", dist: 0 },
          { name: "Sinhagad Fort", type: "Heritage", time: "4h", dist: 25 },
          { name: "Aga Khan Palace", type: "Heritage", time: "1.5h", dist: 8 },
          { name: "Parvati Hill Temple", type: "Spiritual", time: "2h", dist: 5 },
          { name: "Bund Garden", type: "Nature", time: "1.5h", dist: 3 }
        ]
      },
      {
        id: "aurangabad",
        name: "Aurangabad",
        desc: "City of Gates with Ajanta and Ellora caves",
        featured: true,
        places: [
          { name: "Ajanta Caves", type: "Heritage", time: "4h", dist: 0 },
          { name: "Ellora Caves", type: "Heritage", time: "4h", dist: 30 },
          { name: "Bibi Ka Maqbara", type: "Heritage", time: "1.5h", dist: 3 },
          { name: "Panchakki", type: "Heritage", time: "1h", dist: 5 },
          { name: "Daulatabad Fort", type: "Heritage", time: "2h", dist: 15 }
        ]
      }
    ]
  },
  "manipur": {
    name: "Manipur",
    emoji: "💃",
    tagline: "Jewel of India",
    color: "#9370DB",
    cities: [
      {
        id: "imphal",
        name: "Imphal",
        desc: "Capital city with rich cultural heritage",
        featured: true,
        places: [
          { name: "Loktak Lake", type: "Nature", time: "3h", dist: 0 },
          { name: "Kangla Fort", type: "Heritage", time: "2h", dist: 5 },
          { name: "Shree Shree Govindajee Temple", type: "Spiritual", time: "1.5h", dist: 3 },
          { name: "Manipur State Museum", type: "Heritage", time: "1.5h", dist: 2 },
          { name: "INA Memorial", type: "Heritage", time: "1h", dist: 4 }
        ]
      }
    ]
  },
  "meghalaya": {
    name: "Meghalaya",
    emoji: "🌧️",
    tagline: "Abode of Clouds",
    color: "#00CED1",
    cities: [
      {
        id: "shillong",
        name: "Shillong",
        desc: "Scotland of the East with waterfalls",
        featured: true,
        places: [
          { name: "Elephant Falls", type: "Nature", time: "2h", dist: 0 },
          { name: "Shillong Peak", type: "Scenic", time: "3h", dist: 8 },
          { name: "Ward Lake", type: "Nature", time: "1.5h", dist: 2 },
          { name: "Don Bosco Centre", type: "Cultural", time: "1h", dist: 3 },
          { name: "Mawphlang Sacred Forest", type: "Nature", time: "2h", dist: 25 }
        ]
      },
      {
        id: "cherrapunji",
        name: "Cherrapunji",
        desc: "Wettest place on Earth with living root bridges",
        featured: true,
        places: [
          { name: "Nohkalikai Falls", type: "Nature", time: "2h", dist: 0 },
          { name: "Living Root Bridges", type: "Nature", time: "3h", dist: 5 },
          { name: "Mawsmai Cave", type: "Adventure", time: "2h", dist: 8 },
          { name: "Seven Sisters Falls", type: "Nature", time: "1.5h", dist: 3 },
          { name: "Cherrapunji Viewpoint", type: "Scenic", time: "1h", dist: 2 }
        ]
      }
    ]
  },
  "mizoram": {
    name: "Mizoram",
    emoji: "🏞️",
    tagline: "Land of the Hill People",
    color: "#32CD32",
    cities: [
      {
        id: "aizawl",
        name: "Aizawl",
        desc: "Capital city with scenic hills",
        featured: true,
        places: [
          { name: "Solomon's Temple", type: "Spiritual", time: "1.5h", dist: 0 },
          { name: "Durtlang Hills", type: "Scenic", time: "2h", dist: 5 },
          { name: "Mizoram State Museum", type: "Heritage", time: "1.5h", dist: 2 },
          { name: "Aizawl Viewpoint", type: "Scenic", time: "1h", dist: 3 },
          { name: "Reiek Tlang", type: "Scenic", time: "2h", dist: 8 }
        ]
      }
    ]
  },
  "nagaland": {
    name: "Nagaland",
    emoji: "🎭",
    tagline: "Land of Festivals",
    color: "#8B4513",
    cities: [
      {
        id: "kohima",
        name: "Kohima",
        desc: "Capital city with WWII history",
        featured: true,
        places: [
          { name: "Kohima War Cemetery", type: "Heritage", time: "1.5h", dist: 0 },
          { name: "State Museum", type: "Heritage", time: "1.5h", dist: 2 },
          { name: "Kohima Cathedral", type: "Spiritual", time: "1h", dist: 1 },
          { name: "Japfu Peak", type: "Scenic", time: "2h", dist: 5 },
          { name: "Dzuleke", type: "Cultural", time: "1h", dist: 3 }
        ]
      }
    ]
  },
  "odisha": {
    name: "Odisha",
    emoji: "🕉️",
    tagline: "Soul of India",
    color: "#FF6347",
    cities: [
      {
        id: "puri",
        name: "Puri",
        desc: "Home to Jagannath Temple and golden beach",
        featured: true,
        places: [
          { name: "Jagannath Temple", type: "Spiritual", time: "2h", dist: 0 },
          { name: "Puri Beach", type: "Beach", time: "2h", dist: 1 },
          { name: "Konark Sun Temple", type: "Heritage", time: "2h", dist: 35 },
          { name: "Chilika Lake", type: "Nature", time: "4h", dist: 50 },
          { name: "Gundicha Temple", type: "Spiritual", time: "1h", dist: 2 }
        ]
      },
      {
        id: "bhubaneswar",
        name: "Bhubaneswar",
        desc: "Temple city with ancient architecture",
        featured: true,
        places: [
          { name: "Lingaraj Temple", type: "Spiritual", time: "2h", dist: 0 },
          { name: "Udayagiri and Khandagiri Caves", type: "Heritage", time: "2h", dist: 8 },
          { name: "Nandankanan Zoological Park", type: "Nature", time: "3h", dist: 18 },
          { name: "Dhauli Giri", type: "Heritage", time: "1.5h", dist: 12 },
          { name: "State Museum", type: "Heritage", time: "1.5h", dist: 3 }
        ]
      }
    ]
  },
  "punjab": {
    name: "Punjab",
    emoji: "🎶",
    tagline: "Land of Five Rivers",
    color: "#FFD700",
    cities: [
      {
        id: "amritsar",
        name: "Amritsar",
        desc: "Spiritual capital with Golden Temple",
        featured: true,
        places: [
          { name: "Golden Temple", type: "Spiritual", time: "3h", dist: 0 },
          { name: "Jallianwala Bagh", type: "Heritage", time: "1.5h", dist: 2 },
          { name: "Wagah Border", type: "Cultural", time: "2h", dist: 30 },
          { name: "Partition Museum", type: "Heritage", time: "2h", dist: 1 },
          { name: "Ram Bagh Garden", type: "Nature", time: "1.5h", dist: 3 }
        ]
      },
      {
        id: "patiala",
        name: "Patiala",
        desc: "Royal city with palaces and museums",
        featured: false,
        places: [
          { name: "Qila Mubarak", type: "Heritage", time: "2h", dist: 0 },
          { name: "Sheesh Mahal", type: "Heritage", time: "1h", dist: 0.5 },
          { name: "Patiala Museum", type: "Heritage", time: "1.5h", dist: 1 },
          { name: "Moti Bagh Palace", type: "Heritage", time: "1h", dist: 2 }
        ]
      }
    ]
  },
  "rajasthan": {
    name: "Rajasthan",
    emoji: "🏰",
    tagline: "Land of Kings",
    color: "#DC143C",
    cities: [
      {
        id: "jaipur",
        name: "Jaipur",
        desc: "Pink City with palaces and forts",
        featured: true,
        places: [
          { name: "Amber Fort", type: "Heritage", time: "3h", dist: 0 },
          { name: "City Palace", type: "Heritage", time: "2h", dist: 2 },
          { name: "Hawa Mahal", type: "Heritage", time: "1h", dist: 1 },
          { name: "Jantar Mantar", type: "Heritage", time: "1.5h", dist: 3 },
          { name: "Nahargarh Fort", type: "Heritage", time: "2h", dist: 8 },
          { name: "Jaigarh Fort", type: "Heritage", time: "2h", dist: 12 }
        ]
      },
      {
        id: "udaipur",
        name: "Udaipur",
        desc: "City of Lakes with romantic palaces",
        featured: true,
        places: [
          { name: "City Palace", type: "Heritage", time: "3h", dist: 0 },
          { name: "Lake Pichola", type: "Nature", time: "2h", dist: 1 },
          { name: "Jag Mandir", type: "Heritage", time: "1.5h", dist: 2 },
          { name: "Saheliyon Ki Bari", type: "Nature", time: "1.5h", dist: 5 },
          { name: "Fateh Sagar Lake", type: "Nature", time: "2h", dist: 6 },
          { name: "Monsoon Palace", type: "Heritage", time: "1.5h", dist: 8 }
        ]
      },
      {
        id: "jodhpur",
        name: "Jodhpur",
        desc: "Blue City with Mehrangarh Fort",
        featured: true,
        places: [
          { name: "Mehrangarh Fort", type: "Heritage", time: "3h", dist: 0 },
          { name: "Jaswant Thada", type: "Heritage", time: "1h", dist: 2 },
          { name: "Umaid Bhawan Palace", type: "Heritage", time: "1.5h", dist: 3 },
          { name: "Mandore Garden", type: "Nature", time: "1.5h", dist: 8 },
          { name: "Clock Tower Market", type: "Cultural", time: "2h", dist: 1 }
        ]
      }
    ]
  },
  "sikkim": {
    name: "Sikkim",
    emoji: "🏔️",
    tagline: "Land of Hidden Treasures",
    color: "#228B22",
    cities: [
      {
        id: "gangtok",
        name: "Gangtok",
        desc: "Capital city with monasteries and views",
        featured: true,
        places: [
          { name: "Rumtek Monastery", type: "Spiritual", time: "2h", dist: 0 },
          { name: "Enchey Monastery", type: "Spiritual", time: "1.5h", dist: 3 },
          { name: "Tsomgo Lake", type: "Nature", time: "4h", dist: 38 },
          { name: "Nathu La Pass", type: "Scenic", time: "6h", dist: 55 },
          { name: "Ganesh Tok", type: "Scenic", time: "1h", dist: 8 }
        ]
      }
    ]
  },
  "tamil-nadu": {
    name: "Tamil Nadu",
    emoji: "🕉️",
    tagline: "Land of Temples",
    color: "#FF4500",
    cities: [
      {
        id: "chennai",
        name: "Chennai",
        desc: "Gateway to South India with beaches",
        featured: true,
        places: [
          { name: "Marina Beach", type: "Beach", time: "2h", dist: 0 },
          { name: "Kapaleeshwarar Temple", type: "Spiritual", time: "1.5h", dist: 5 },
          { name: "Fort St. George", type: "Heritage", time: "2h", dist: 3 },
          { name: "Government Museum", type: "Heritage", time: "2h", dist: 4 },
          { name: "San Thome Basilica", type: "Spiritual", time: "1h", dist: 8 }
        ]
      },
      {
        id: "madurai",
        name: "Madurai",
        desc: "Temple city with Meenakshi Temple",
        featured: true,
        places: [
          { name: "Meenakshi Temple", type: "Spiritual", time: "3h", dist: 0 },
          { name: "Thirumalai Nayakkar Palace", type: "Heritage", time: "1.5h", dist: 2 },
          { name: "Gandhi Museum", type: "Heritage", time: "1.5h", dist: 3 },
          { name: "Koodal Azhagar Temple", type: "Spiritual", time: "1h", dist: 5 },
          { name: "Vaigai Dam", type: "Scenic", time: "1.5h", dist: 12 }
        ]
      },
      {
        id: "kanyakumari",
        name: "Kanyakumari",
        desc: "Land's end with three seas meeting",
        featured: true,
        places: [
          { name: "Vivekananda Rock Memorial", type: "Spiritual", time: "2h", dist: 0 },
          { name: "Kanyakumari Temple", type: "Spiritual", time: "1h", dist: 1 },
          { name: "Sunset Point", type: "Scenic", time: "1h", dist: 0.5 },
          { name: "Suchindram Temple", type: "Spiritual", time: "1.5h", dist: 12 },
          { name: "Padmanabhapuram Palace", type: "Heritage", time: "2h", dist: 35 }
        ]
      }
    ]
  },
  "telangana": {
    name: "Telangana",
    emoji: "🏛️",
    tagline: "Kohinoor of India",
    color: "#FF6347",
    cities: [
      {
        id: "hyderabad",
        name: "Hyderabad",
        desc: "City of Pearls with Charminar and Golconda",
        featured: true,
        places: [
          { name: "Charminar", type: "Heritage", time: "1.5h", dist: 0 },
          { name: "Golconda Fort", type: "Heritage", time: "2h", dist: 10 },
          { name: "Hussain Sagar Lake", type: "Nature", time: "2h", dist: 5 },
          { name: "Salar Jung Museum", type: "Heritage", time: "2h", dist: 3 },
          { name: "Birla Mandir", type: "Spiritual", time: "1h", dist: 8 },
          { name: "Nehru Zoological Park", type: "Nature", time: "2h", dist: 12 }
        ]
      },
      {
        id: "warangal",
        name: "Warangal",
        desc: "Ancient capital with thousand pillar temple",
        featured: false,
        places: [
          { name: "Thousand Pillar Temple", type: "Heritage", time: "1.5h", dist: 0 },
          { name: "Warangal Fort", type: "Heritage", time: "2h", dist: 2 },
          { name: "Ramappa Temple", type: "Spiritual", time: "1h", dist: 65 },
          { name: "Pakhal Lake", type: "Nature", time: "1.5h", dist: 45 }
        ]
      }
    ]
  },
  "tripura": {
    name: "Tripura",
    emoji: "🌺",
    tagline: "Land of Eleven Gods",
    color: "#9370DB",
    cities: [
      {
        id: "agartala",
        name: "Agartala",
        desc: "Capital city with palaces and temples",
        featured: true,
        places: [
          { name: "Ujjayanta Palace", type: "Heritage", time: "1.5h", dist: 0 },
          { name: "Tripura Government Museum", type: "Heritage", time: "1.5h", dist: 2 },
          { name: "Neermahal", type: "Heritage", time: "2h", dist: 55 },
          { name: "Jagannath Temple", type: "Spiritual", time: "1h", dist: 1 },
          { name: "Heritage Park", type: "Cultural", time: "1.5h", dist: 3 }
        ]
      }
    ]
  },
  "uttar-pradesh": {
    name: "Uttar Pradesh",
    emoji: "🕌",
    tagline: "Heartland of India",
    color: "#8B0000",
    cities: [
      {
        id: "agra",
        name: "Agra",
        desc: "Home to Taj Mahal and Mughal monuments",
        featured: true,
        places: [
          { name: "Taj Mahal", type: "Heritage", time: "3h", dist: 0 },
          { name: "Agra Fort", type: "Heritage", time: "2.5h", dist: 2 },
          { name: "Fatehpur Sikri", type: "Heritage", time: "3h", dist: 40 },
          { name: "Itmad-ud-Daula", type: "Heritage", time: "1.5h", dist: 8 },
          { name: "Mehtab Bagh", type: "Scenic", time: "1h", dist: 1 }
        ]
      },
      {
        id: "varanasi",
        name: "Varanasi",
        desc: "Spiritual capital on the Ganges",
        featured: true,
        places: [
          { name: "Dashashwamedh Ghat", type: "Spiritual", time: "2h", dist: 0 },
          { name: "Kashi Vishwanath Temple", type: "Spiritual", time: "1.5h", dist: 1 },
          { name: "Sarnath", type: "Spiritual", time: "3h", dist: 10 },
          { name: "Ramanagar Fort", type: "Heritage", time: "1.5h", dist: 5 },
          { name: "Tulsi Manas Temple", type: "Spiritual", time: "1h", dist: 3 }
        ]
      },
      {
        id: "lucknow",
        name: "Lucknow",
        desc: "City of Nawabs with Mughal architecture",
        featured: true,
        places: [
          { name: "Bara Imambara", type: "Heritage", time: "2h", dist: 0 },
          { name: "Chota Imambara", type: "Heritage", time: "1.5h", dist: 1 },
          { name: "Rumi Darwaza", type: "Heritage", time: "1h", dist: 2 },
          { name: "Ambedkar Memorial Park", type: "Cultural", time: "1.5h", dist: 5 },
          { name: "Hussainabad Clock Tower", type: "Heritage", time: "1h", dist: 3 }
        ]
      }
    ]
  },
  "uttarakhand": {
    name: "Uttarakhand",
    emoji: "🏔️",
    tagline: "Dev Bhumi",
    color: "#228B22",
    cities: [
      {
        id: "rishikesh",
        name: "Rishikesh",
        desc: "Yoga capital with Ganges and adventure",
        featured: true,
        places: [
          { name: "Triveni Ghat", type: "Spiritual", time: "2h", dist: 0 },
          { name: "Beatles Ashram", type: "Cultural", time: "1.5h", dist: 5 },
          { name: "Neer Garh Waterfall", type: "Nature", time: "2h", dist: 8 },
          { name: "Chotiwala", type: "Adventure", time: "3h", dist: 12 },
          { name: "Kempty Falls", type: "Nature", time: "2h", dist: 15 }
        ]
      },
      {
        id: "nainital",
        name: "Nainital",
        desc: "Lake city with scenic beauty",
        featured: true,
        places: [
          { name: "Naini Lake", type: "Nature", time: "2h", dist: 0 },
          { name: "Snow View Point", type: "Scenic", time: "1.5h", dist: 3 },
          { name: "Naina Devi Temple", type: "Spiritual", time: "1h", dist: 1 },
          { name: "Tiffin Top", type: "Scenic", time: "2h", dist: 4 },
          { name: "Sukhatal Lake", type: "Nature", time: "3h", dist: 6 }
        ]
      }
    ]
  },
  "west-bengal": {
    name: "West Bengal",
    emoji: "🎨",
    tagline: "Land of Tagore",
    color: "#FF6347",
    cities: [
      {
        id: "kolkata",
        name: "Kolkata",
        desc: "Cultural capital with colonial heritage",
        featured: true,
        places: [
          { name: "Victoria Memorial", type: "Heritage", time: "2h", dist: 0 },
          { name: "Howrah Bridge", type: "Scenic", time: "1h", dist: 3 },
          { name: "Kalighat Temple", type: "Spiritual", time: "1.5h", dist: 5 },
          { name: "South City Mall", type: "Cultural", time: "2h", dist: 8 },
          { name: "Princep Ghat", type: "Scenic", time: "1h", dist: 2 },
          { name: "Marble Palace", type: "Heritage", time: "1.5h", dist: 6 }
        ]
      },
      {
        id: "darjeeling",
        name: "Darjeeling",
        desc: "Queen of Hills with tea gardens",
        featured: true,
        places: [
          { name: "Tiger Hill", type: "Scenic", time: "2h", dist: 0 },
          { name: "Batasia Loop", type: "Scenic", time: "1h", dist: 5 },
          { name: "Darjeeling Himalayan Railway", type: "Cultural", time: "3h", dist: 2 },
          { name: "Peace Pagoda", type: "Spiritual", time: "1.5h", dist: 8 },
          { name: "Tea Gardens", type: "Scenic", time: "2h", dist: 3 }
        ]
      }
    ]
  },
  "andaman-nicobar": {
    name: "Andaman & Nicobar Islands",
    emoji: "🏝️",
    tagline: "Blue Paradise",
    color: "#00CED1",
    cities: [
      {
        id: "port-blair",
        name: "Port Blair",
        desc: "Capital with cellular jail and beaches",
        featured: true,
        places: [
          { name: "Cellular Jail", type: "Heritage", time: "2h", dist: 0 },
          { name: "Ross Island", type: "Heritage", time: "3h", dist: 2 },
          { name: "Havelock Island", type: "Beach", time: "6h", dist: 55 },
          { name: "Neil Island", type: "Beach", time: "4h", dist: 35 },
          { name: "Radhanagar Beach", type: "Beach", time: "2h", dist: 55 }
        ]
      }
    ]
  },
  "chandigarh": {
    name: "Chandigarh",
    emoji: "🏛️",
    tagline: "City Beautiful",
    color: "#FF6347",
    cities: [
      {
        id: "chandigarh",
        name: "Chandigarh",
        desc: "Planned city with gardens and museums",
        featured: true,
        places: [
          { name: "Rock Garden", type: "Cultural", time: "2h", dist: 0 },
          { name: "Sukhna Lake", type: "Nature", time: "2h", dist: 5 },
          { name: "Rose Garden", type: "Nature", time: "1.5h", dist: 8 },
          { name: "Government Museum", type: "Heritage", time: "2h", dist: 3 },
          { name: "Elphinstone Road", type: "Cultural", time: "1h", dist: 2 }
        ]
      }
    ]
  },
  "dadra-nagar-haveli": {
    name: "Dadra and Nagar Haveli and Daman and Diu",
    emoji: "🏖️",
    tagline: "Tropical Paradise",
    color: "#FFD700",
    cities: [
      {
        id: "daman",
        name: "Daman",
        desc: "Portuguese heritage with beaches",
        featured: true,
        places: [
          { name: "Fort of St. Jerome", type: "Heritage", time: "1.5h", dist: 0 },
          { name: "Jampore Beach", type: "Beach", time: "2h", dist: 2 },
          { name: "Devka Beach", type: "Beach", time: "2h", dist: 5 },
          { name: "Moti Daman", type: "Scenic", time: "1h", dist: 1 },
          { name: "Nani Daman", type: "Cultural", time: "1h", dist: 3 }
        ]
      }
    ]
  },
  "delhi": {
    name: "Delhi",
    emoji: "🏛️",
    tagline: "Capital of India",
    color: "#DC143C",
    cities: [
      {
        id: "delhi",
        name: "Delhi",
        desc: "Imperial city with Mughal monuments",
        featured: true,
        places: [
          { name: "Red Fort", type: "Heritage", time: "2h", dist: 0 },
          { name: "Qutub Minar", type: "Heritage", time: "1.5h", dist: 15 },
          { name: "India Gate", type: "Heritage", time: "1h", dist: 5 },
          { name: "Lotus Temple", type: "Spiritual", time: "1h", dist: 12 },
          { name: "Humayun's Tomb", type: "Heritage", time: "1.5h", dist: 8 },
          { name: "Akshardham Temple", type: "Spiritual", time: "3h", dist: 10 }
        ]
      }
    ]
  },
  "lakshadweep": {
    name: "Lakshadweep",
    emoji: "🏝️",
    tagline: "Coral Paradise",
    color: "#00CED1",
    cities: [
      {
        id: "kavaratti",
        name: "Kavaratti",
        desc: "Capital island with coral reefs",
        featured: true,
        places: [
          { name: "Ujra Mosque", type: "Spiritual", time: "1h", dist: 0 },
          { name: "Coral Reef", type: "Nature", time: "2h", dist: 1 },
          { name: "Marine Aquarium", type: "Nature", time: "1.5h", dist: 2 },
          { name: "Beach", type: "Beach", time: "2h", dist: 0.5 },
          { name: "Water Sports", type: "Adventure", time: "3h", dist: 1 }
        ]
      }
    ]
  },
  "puducherry": {
    name: "Puducherry",
    emoji: "🏖️",
    tagline: "French Riviera of the East",
    color: "#9370DB",
    cities: [
      {
        id: "puducherry",
        name: "Puducherry",
        desc: "French colonial town with beaches",
        featured: true,
        places: [
          { name: "Promenade Beach", type: "Beach", time: "2h", dist: 0 },
          { name: "Auroville", type: "Spiritual", time: "3h", dist: 10 },
          { name: "Sri Aurobindo Ashram", type: "Spiritual", time: "1.5h", dist: 2 },
          { name: "French War Memorial", type: "Heritage", time: "1h", dist: 1 },
          { name: "Paradise Beach", type: "Beach", time: "2h", dist: 8 }
        ]
      }
    ]
  }
};