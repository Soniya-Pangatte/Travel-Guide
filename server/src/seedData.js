require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { State, Place, Hotel, Guide, User } = require('./models');

const EDITORIAL_STATE_MEDIA = {
  rajasthan: {
    coverImage: 'https://images.unsplash.com/photo-1599661046827-dacff0c0f09a?auto=format&fit=crop&w=1000&q=82',
    imageAttribution: { displayName: 'Editorial Jaipur architecture photo on Unsplash', url: 'https://unsplash.com/?utm_source=roveindia&utm_medium=referral', provider: 'unsplash' },
  },
  kerala: {
    coverImage: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1000&q=82',
    imageAttribution: { displayName: 'Editorial Kerala backwaters photo on Unsplash', url: 'https://unsplash.com/?utm_source=roveindia&utm_medium=referral', provider: 'unsplash' },
  },
  goa: {
    coverImage: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1000&q=82',
    imageAttribution: { displayName: 'Editorial Goa coastline photo on Unsplash', url: 'https://unsplash.com/?utm_source=roveindia&utm_medium=referral', provider: 'unsplash' },
  },
  'himachal-pradesh': {
    coverImage: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1000&q=82',
    imageAttribution: { displayName: 'Editorial Himachal Himalayan valley photo on Unsplash', url: 'https://unsplash.com/?utm_source=roveindia&utm_medium=referral', provider: 'unsplash' },
  },
  'uttar-pradesh': {
    coverImage: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1000&q=82',
    imageAttribution: { displayName: 'Editorial Agra Taj Mahal photo on Unsplash', url: 'https://unsplash.com/?utm_source=roveindia&utm_medium=referral', provider: 'unsplash' },
  },
  maharashtra: {
    coverImage: 'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?auto=format&fit=crop&w=1000&q=82',
    imageAttribution: { displayName: 'Editorial Mumbai skyline & seafront photo on Unsplash', url: 'https://unsplash.com/?utm_source=roveindia&utm_medium=referral', provider: 'unsplash' },
  },
  punjab: {
    coverImage: 'https://images.unsplash.com/photo-1609947017136-9daf32a5eb16?auto=format&fit=crop&w=1000&q=82',
    imageAttribution: { displayName: 'Editorial Amritsar Golden Temple photo on Unsplash', url: 'https://unsplash.com/?utm_source=roveindia&utm_medium=referral', provider: 'unsplash' },
  },
};

const STATES = [
  { slug:'rajasthan',     name:'Rajasthan',           type:'state', tagline:'Land of Kings',          region:'north',     capital:'Jaipur',              popularCities:['Jaipur','Udaipur','Jaisalmer','Jodhpur'], culturalHighlights:['Rajput Forts & Palaces','Thar Desert Folk Music','Haveli Frescoes'], bestTimeSource:'India Meteorological Department & Rajasthan Tourism calendar', language:'Hindi, Rajasthani', bestSeason:'Oct–Mar', climate:'Desert — hot dry summers, mild winters', avgBudget:{budget:1200,mid:3500,luxury:9000}, topTags:['heritage','forts','palaces','desert','culture'],       coordinates:{lat:27.0238,lng:74.2179}, featured:true,  rating:4.8, reviewCount:12450 },
  { slug:'kerala',        name:'Kerala',              type:'state', tagline:"God's Own Country",       region:'south',     capital:'Thiruvananthapuram',  popularCities:['Kochi','Alleppey','Munnar','Varkala'], culturalHighlights:['Alleppey Backwater Houseboats','Kathakali Classical Theatre','Munnar Tea Estates'], bestTimeSource:'India Meteorological Department & Kerala Tourism calendar', language:'Malayalam',         bestSeason:'Sep–Mar', climate:'Tropical — warm year-round, heavy monsoon Jun–Aug',    avgBudget:{budget:1000,mid:3000,luxury:8000}, topTags:['backwaters','beaches','ayurveda','wildlife','spices'],  coordinates:{lat:10.8505,lng:76.2711}, featured:true,  rating:4.9, reviewCount:18200 },
  { slug:'goa',           name:'Goa',                 type:'state', tagline:'Pearl of the Orient',     region:'west',      capital:'Panaji',              popularCities:['Panaji','Calangute','Old Goa','Palolem'], culturalHighlights:['Indo-Portuguese Latin Quarters','Coastal Beaches','Spice Plantations'], bestTimeSource:'India Meteorological Department & Goa Tourism calendar', language:'Konkani, English',  bestSeason:'Nov–Feb', climate:'Tropical coastal — comfortable winters, hot humid summers', avgBudget:{budget:1500,mid:4000,luxury:12000}, topTags:['beaches','nightlife','portuguese','seafood','watersports'], coordinates:{lat:15.2993,lng:74.1240}, featured:true,  rating:4.7, reviewCount:22100 },
  { slug:'himachal-pradesh', name:'Himachal Pradesh', type:'state', tagline:'Dev Bhoomi',              region:'north',     capital:'Shimla',              popularCities:['Shimla','Manali','Dharamshala','Spiti'], culturalHighlights:['Himalayan Mountain Passes','Tibetan Monasteries','Apple Orchard Valleys'], bestTimeSource:'India Meteorological Department & Himachal Tourism calendar', language:'Hindi, Pahari',     bestSeason:'Mar–Jun, Sep–Nov', climate:'Alpine — cold winters with snowfall, pleasant summers', avgBudget:{budget:1100,mid:2800,luxury:7000}, topTags:['mountains','trekking','snow','adventure','monasteries'], coordinates:{lat:31.1048,lng:77.1734}, featured:true,  rating:4.8, reviewCount:15600 },
  { slug:'uttar-pradesh', name:'Uttar Pradesh',       type:'state', tagline:'Heart of India',          region:'north',     capital:'Lucknow',             popularCities:['Agra','Varanasi','Lucknow','Prayagraj'], culturalHighlights:['Mughal Monuments in Agra','Ganga Aarti at Varanasi','Awadhi Culinary Heritage'], bestTimeSource:'India Meteorological Department & UP Tourism calendar', language:'Hindi',             bestSeason:'Oct–Mar', climate:'Semi-arid — cool winters, very hot summers',           avgBudget:{budget:900,mid:2500,luxury:7000},  topTags:['tajmahal','varanasi','spirituality','mughal','cuisine'],  coordinates:{lat:26.8467,lng:80.9462}, featured:true,  rating:4.6, reviewCount:20100 },
  { slug:'maharashtra',   name:'Maharashtra',         type:'state', tagline:'Gateway of India',        region:'west',      capital:'Mumbai',              popularCities:['Mumbai','Pune','Aurangabad','Lonavala'], culturalHighlights:['Ajanta & Ellora Rock-Cut Caves','Sahyadri Maratha Forts','Konkan Coast & Mumbai Harbour'], bestTimeSource:'India Meteorological Department & MTDC calendar', language:'Marathi',           bestSeason:'Nov–Feb', climate:'Varied — coastal humid, Deccan semi-arid, Ghats rainy',  avgBudget:{budget:1300,mid:4000,luxury:15000}, topTags:['mumbai','pune','caves','forts','food'],            coordinates:{lat:19.7515,lng:75.7139}, featured:true,  rating:4.6, reviewCount:17800 },
  { slug:'tamil-nadu',    name:'Tamil Nadu',          type:'state', tagline:'Land of Temples',         region:'south',     capital:'Chennai',             popularCities:['Chennai','Madurai','Ooty','Mahabalipuram'], culturalHighlights:['Dravidian Gopuram Temples','Bharatanatyam Heritage','Nilgiri Hill Stations'], bestTimeSource:'India Meteorological Department calendar', language:'Tamil',             bestSeason:'Nov–Mar', climate:'Tropical — hot, two monsoon seasons',                  avgBudget:{budget:900,mid:2500,luxury:7000},  topTags:['temples','silk','classical-dance','beaches','cuisine'],  coordinates:{lat:11.1271,lng:78.6569}, featured:true,  rating:4.7, reviewCount:13400 },
  { slug:'west-bengal',   name:'West Bengal',         type:'state', tagline:'Cultural Capital of India', region:'east',    capital:'Kolkata',             popularCities:['Kolkata','Darjeeling','Sundarbans','Santiniketan'], culturalHighlights:['Kolkata Literary & Victoria Heritage','Darjeeling Toy Train & Tea Gardens','Sundarbans Mangrove Delta'], bestTimeSource:'India Meteorological Department calendar', language:'Bengali',           bestSeason:'Oct–Feb', climate:'Tropical — humid, heavy monsoon',                      avgBudget:{budget:900,mid:2500,luxury:7000},  topTags:['culture','kolkata','darjeeling','tea','arts'],          coordinates:{lat:22.9868,lng:87.8550}, featured:false, rating:4.6, reviewCount:11200 },
  { slug:'karnataka',     name:'Karnataka',           type:'state', tagline:'One State, Many Worlds',  region:'south',     capital:'Bengaluru',           popularCities:['Bengaluru','Mysuru','Hampi','Coorg'], culturalHighlights:['Hampi Vijayanagara Ruins','Mysuru Royal Heritage','Coorg Coffee Plantations'], bestTimeSource:'India Meteorological Department & Karnataka Tourism calendar', language:'Kannada',           bestSeason:'Oct–Mar', climate:'Varied — coastal, hilly Ghats, semi-arid Deccan',      avgBudget:{budget:1000,mid:3000,luxury:8000},  topTags:['hampi','wildlife','coorg','mysore','tech'],             coordinates:{lat:15.3173,lng:75.7139}, featured:true,  rating:4.7, reviewCount:14500 },
  { slug:'ladakh',        name:'Ladakh',              type:'union_territory', tagline:'Land of High Passes', region:'north', capital:'Leh',               popularCities:['Leh','Nubra Valley','Pangong','Kargil'], culturalHighlights:['High-Altitude Buddhist Monasteries','Pangong & Tso Moriri Lakes','Khardung La Mountain Passes'], bestTimeSource:'India Meteorological Department alpine season advisory', language:'Ladakhi, Hindi',    bestSeason:'Jun–Sep', climate:'Cold desert — extreme winters, short pleasant summer',  avgBudget:{budget:2000,mid:5000,luxury:14000}, topTags:['high-altitude','monasteries','pangong','adventure','bikes'], coordinates:{lat:34.1526,lng:77.5770}, featured:true,  rating:4.9, reviewCount:9800 },
  { slug:'andhra-pradesh',name:'Andhra Pradesh',      type:'state', tagline:'Land of Temples & Coast', region:'south',     capital:'Amaravati',           popularCities:['Visakhapatnam','Tirupati','Araku Valley','Vijayawada'], culturalHighlights:['Tirumala Hills Heritage','Araku Coffee Valleys','Bay of Bengal Coastline'], bestTimeSource:'India Meteorological Department calendar', language:'Telugu',            bestSeason:'Oct–Feb', climate:'Tropical — hot summers, moderate winters',             avgBudget:{budget:900,mid:2500,luxury:6500},  topTags:['tirupati','beaches','temples','cuisine','pearls'],       coordinates:{lat:15.9129,lng:79.7400}, featured:false, rating:4.5, reviewCount:8900 },
  { slug:'telangana',     name:'Telangana',           type:'state', tagline:'Land of Deccan Heritage', region:'south',     capital:'Hyderabad',           popularCities:['Hyderabad','Warangal','Nagarjuna Sagar'], culturalHighlights:['Charminar & Golconda Fort','Kakatiya Temple Architecture','Hyderabadi Culinary Tradition'], bestTimeSource:'India Meteorological Department calendar', language:'Telugu, Urdu',     bestSeason:'Oct–Feb', climate:'Semi-arid tropical — warm summers, pleasant winters',     avgBudget:{budget:1000,mid:3000,luxury:9000}, topTags:['charminar','golconda','hyderabad','biryani','heritage'], coordinates:{lat:18.1124,lng:79.0193}, featured:true, rating:4.6, reviewCount:11800 },
  { slug:'gujarat',       name:'Gujarat',             type:'state', tagline:'Jewel of Western India',  region:'west',      capital:'Gandhinagar',         popularCities:['Ahmedabad','Kutch','Gir','Vadodara'], culturalHighlights:['White Rann of Kutch','Sasan Gir Asiatic Lions','UNESCO Stepwells of Patan'], bestTimeSource:'India Meteorological Department & Gujarat Tourism calendar', language:'Gujarati',          bestSeason:'Oct–Mar', climate:'Semi-arid — hot summers, mild winters',                avgBudget:{budget:1000,mid:3000,luxury:8000},  topTags:['rann-of-kutch','gir','heritage','food','festivals'],     coordinates:{lat:22.2587,lng:71.1924}, featured:true,  rating:4.6, reviewCount:10500 },
  { slug:'punjab',        name:'Punjab',              type:'state', tagline:'Land of Five Rivers',     region:'north',     capital:'Chandigarh',          popularCities:['Amritsar','Chandigarh','Patiala','Anandpur Sahib'], culturalHighlights:['Sri Harmandir Sahib (Golden Temple)','Wagah Border Ceremony','Punjabi Hospitality & Cuisine'], bestTimeSource:'India Meteorological Department calendar', language:'Punjabi, Hindi',    bestSeason:'Oct–Mar', climate:'Continental — cold winters, very hot summers',         avgBudget:{budget:1000,mid:2800,luxury:7000},  topTags:['golden-temple','amritsar','food','culture','heritage'],  coordinates:{lat:31.1471,lng:75.3412}, featured:false, rating:4.7, reviewCount:12000 },
  { slug:'haryana',       name:'Haryana',             type:'state', tagline:'Vedic Heritage & Plains', region:'north',     capital:'Chandigarh',          popularCities:['Gurugram','Kurukshetra','Pinjore','Panchkula'], culturalHighlights:['Kurukshetra Heritage Sites','Pinjore Mughal Gardens','Sultanpur Bird Sanctuary'], bestTimeSource:'India Meteorological Department calendar', language:'Hindi, Haryanvi',   bestSeason:'Oct–Mar', climate:'Semi-arid continental — crisp winters, hot summers',      avgBudget:{budget:1000,mid:2600,luxury:7500}, topTags:['kurukshetra','gardens','birding','plains','craft'],     coordinates:{lat:29.0588,lng:76.0856}, featured:false, rating:4.2, reviewCount:4200 },
  { slug:'madhya-pradesh',name:'Madhya Pradesh',      type:'state', tagline:'Heart of India',          region:'central',   capital:'Bhopal',              popularCities:['Khajuraho','Ujjain','Gwalior','Pachmarhi'], culturalHighlights:['Khajuraho Sculpted Temples','Bandhavgarh & Kanha Tiger Reserves','Sanchi Stupa'], bestTimeSource:'India Meteorological Department calendar', language:'Hindi',             bestSeason:'Oct–Mar', climate:'Tropical — hot summers, pleasant winters',             avgBudget:{budget:900,mid:2500,luxury:7000},  topTags:['khajuraho','tigers','forts','caves','wildlife'],         coordinates:{lat:22.9734,lng:78.6569}, featured:false, rating:4.5, reviewCount:9100 },
  { slug:'odisha',        name:'Odisha',              type:'state', tagline:'Soul of Incredible India',region:'east',      capital:'Bhubaneswar',         popularCities:['Bhubaneswar','Puri','Konark','Chilika'], culturalHighlights:['Konark Sun Temple Architecture','Chilika Brackish Lagoon','Classical Odissi Dance'], bestTimeSource:'India Meteorological Department calendar', language:'Odia',              bestSeason:'Oct–Feb', climate:'Tropical — hot, two monsoon seasons',                  avgBudget:{budget:800,mid:2200,luxury:6000},  topTags:['jagannath','konark','beaches','tribes','classical-dance'],coordinates:{lat:20.9517,lng:85.0985}, featured:false, rating:4.5, reviewCount:7800 },
  { slug:'assam',         name:'Assam',               type:'state', tagline:'Land of the Red River',   region:'northeast', capital:'Dispur',              popularCities:['Guwahati','Kaziranga','Majuli','Sivasagar'], culturalHighlights:['Kaziranga One-Horned Rhino Park','Majuli River Island Satras','Upper Assam Tea Estates'], bestTimeSource:'India Meteorological Department & Kaziranga park calendar', language:'Assamese',          bestSeason:'Oct–Apr', climate:'Tropical monsoon — heavy rainfall, pleasant winters',  avgBudget:{budget:900,mid:2500,luxury:6500},  topTags:['kaziranga','tea','brahmaputra','wildlife','culture'],    coordinates:{lat:26.2006,lng:92.9376}, featured:false, rating:4.6, reviewCount:6700 },
  { slug:'jammu-kashmir', name:'Jammu & Kashmir',     type:'union_territory', tagline:'Paradise on Earth', region:'north', capital:'Srinagar',           popularCities:['Srinagar','Gulmarg','Pahalgam','Jammu'], culturalHighlights:['Dal Lake Shikaras & Houseboats','Gulmarg Alpine Meadows','Mughal Chashme Shahi Gardens'], bestTimeSource:'India Meteorological Department alpine & valley calendar', language:'Kashmiri, Dogri',   bestSeason:'Apr–Oct', climate:'Mountain — cold snowy winters, beautiful spring & autumn', avgBudget:{budget:1500,mid:4000,luxury:12000}, topTags:['dal-lake','houseboats','valleys','meadows','mountains'], coordinates:{lat:33.7782,lng:76.5762}, featured:true,  rating:4.8, reviewCount:14200 },
  { slug:'uttarakhand',   name:'Uttarakhand',         type:'state', tagline:'Dev Bhoomi of the Himalayas', region:'north', capital:'Dehradun',            popularCities:['Rishikesh','Nainital','Mussoorie','Haridwar'], culturalHighlights:['Rishikesh Ganges Yoga Capital','Valley of Flowers National Park','Jim Corbett Wildlife'], bestTimeSource:'India Meteorological Department calendar', language:'Hindi, Garhwali',   bestSeason:'Mar–Jun, Sep–Nov', climate:'Varies by altitude — Himalayan to subtropical',        avgBudget:{budget:1100,mid:2800,luxury:7500},  topTags:['rishikesh','char-dham','trekking','yoga','wildlife'],    coordinates:{lat:30.0668,lng:79.0193}, featured:false, rating:4.7, reviewCount:11000 },
  { slug:'jharkhand',     name:'Jharkhand',           type:'state', tagline:'Land of Forests',         region:'east',      capital:'Ranchi',              popularCities:['Ranchi','Deoghar','Netarhat','Betla'], culturalHighlights:['Hundru & Dassam Waterfalls','Netarhat Chotanagpur Plateau','Tribal Art & Sohrai Murals'], bestTimeSource:'India Meteorological Department calendar', language:'Hindi, Santali',    bestSeason:'Oct–Mar', climate:'Tropical — humid, heavy monsoon',                      avgBudget:{budget:800,mid:2000,luxury:5500},  topTags:['waterfalls','forests','tribes','wildlife','temples'],    coordinates:{lat:23.6102,lng:85.2799}, featured:false, rating:4.2, reviewCount:3200 },
  { slug:'bihar',         name:'Bihar',               type:'state', tagline:'Cradle of Civilization',  region:'east',      capital:'Patna',               popularCities:['Bodh Gaya','Nalanda','Rajgir','Patna'], culturalHighlights:['Mahabodhi Temple Complex','Ancient Nalanda Mahavihara','Madhubani Mithila Paintings'], bestTimeSource:'India Meteorological Department calendar', language:'Hindi, Bhojpuri',   bestSeason:'Oct–Mar', climate:'Semi-arid — hot summers, cool winters',                avgBudget:{budget:700,mid:2000,luxury:5000},  topTags:['bodh-gaya','nalanda','spirituality','history','culture'],coordinates:{lat:25.0961,lng:85.3131}, featured:false, rating:4.3, reviewCount:5400 },
  { slug:'chhattisgarh',  name:'Chhattisgarh',        type:'state', tagline:'Rice Bowl of India',      region:'central',   capital:'Raipur',              popularCities:['Jagdalpur','Raipur','Sirpur','Chitrakote'], culturalHighlights:['Chitrakote Horseshoe Falls','Bastar Handicrafts & Bell Metal','Kanger Valley Limestone Caves'], bestTimeSource:'India Meteorological Department calendar', language:'Hindi, Chhattisgarhi', bestSeason:'Oct–Mar', climate:'Tropical — hot, heavy monsoon',                     avgBudget:{budget:700,mid:2000,luxury:5000},  topTags:['waterfalls','tribes','forests','temples','wildlife'],    coordinates:{lat:21.2787,lng:81.8661}, featured:false, rating:4.2, reviewCount:2800 },
  { slug:'manipur',       name:'Manipur',             type:'state', tagline:'Jewel of India',          region:'northeast', capital:'Imphal',              popularCities:['Imphal','Loktak','Moirang','Ukhrul'], culturalHighlights:['Loktak Floating Phumdis Lake','Ras Lila Classical Dance','Ima Keithel All-Women Market'], bestTimeSource:'India Meteorological Department calendar', language:'Meitei, Bengali',   bestSeason:'Oct–Apr', climate:'Subtropical — cool winters, warm humid summers',        avgBudget:{budget:1000,mid:2500,luxury:6000},  topTags:['loktak-lake','classical-dance','war-cemetery','nature'], coordinates:{lat:24.6637,lng:93.9063}, featured:false, rating:4.4, reviewCount:2400 },
  { slug:'meghalaya',     name:'Meghalaya',           type:'state', tagline:'Abode of Clouds',         region:'northeast', capital:'Shillong',            popularCities:['Shillong','Sohra','Mawlynnong','Dawki'], culturalHighlights:['Double-Decker Living Root Bridges','Nohkalikai Plunge Waterfall','Crystal Umngot River in Dawki'], bestTimeSource:'India Meteorological Department & Meghalaya Tourism calendar', language:'Khasi, Garo',       bestSeason:'Oct–May', climate:'Wettest place on earth — lush, misty, cool',           avgBudget:{budget:1000,mid:2800,luxury:7000},  topTags:['root-bridges','waterfalls','caves','scotland-of-east'],  coordinates:{lat:25.4670,lng:91.3662}, featured:false, rating:4.7, reviewCount:5600 },
  { slug:'nagaland',      name:'Nagaland',            type:'state', tagline:'Land of Festivals',       region:'northeast', capital:'Kohima',              popularCities:['Kohima','Dimapur','Mokokchung','Dzukou'], culturalHighlights:['Hornbill Cultural Festival','Dzukou Valley Seasonal Blooms','Naga Heritage Villages'], bestTimeSource:'India Meteorological Department calendar', language:'Nagamese, English', bestSeason:'Oct–Apr', climate:'Subtropical — pleasant year-round, cool winters',       avgBudget:{budget:1200,mid:3000,luxury:7000},  topTags:['hornbill-festival','tribes','war-cemetery','trekking'],  coordinates:{lat:26.1584,lng:94.5624}, featured:false, rating:4.5, reviewCount:3100 },
  { slug:'mizoram',       name:'Mizoram',             type:'state', tagline:'Land of Blue Mountains',  region:'northeast', capital:'Aizawl',              popularCities:['Aizawl','Champhai','Reiek','Thenzawl'], culturalHighlights:['Phawngpui Blue Mountain','Bamboo Cheraw Dance','Ridge-Top Towns & Vantawng Falls'], bestTimeSource:'India Meteorological Department calendar', language:'Mizo, English',     bestSeason:'Sep–Mar', climate:'Subtropical — cool pleasant climate',                   avgBudget:{budget:1100,mid:2800,luxury:7000},  topTags:['blue-mountain','forests','culture','peace','scenic'],    coordinates:{lat:23.1645,lng:92.9376}, featured:false, rating:4.4, reviewCount:1800 },
  { slug:'sikkim',        name:'Sikkim',              type:'state', tagline:'Land of Monasteries',     region:'northeast', capital:'Gangtok',             popularCities:['Gangtok','Pelling','Lachung','Ravangla'], culturalHighlights:['Rumtek & Pemayangtse Monasteries','Khangchendzonga Alpine Views','Tsomgo High-Altitude Lake'], bestTimeSource:'India Meteorological Department & Sikkim Tourism calendar', language:'Nepali, Sikkimese', bestSeason:'Mar–May, Sep–Dec', climate:'Alpine — cold winters, pleasant summers',            avgBudget:{budget:1300,mid:3500,luxury:9000},  topTags:['monasteries','kangchenjunga','lakes','trekking','clean'], coordinates:{lat:27.5330,lng:88.5122}, featured:false, rating:4.8, reviewCount:7900 },
  { slug:'tripura',       name:'Tripura',             type:'state', tagline:'Land of Fourteen Gods',   region:'northeast', capital:'Agartala',            popularCities:['Agartala','Udaipur','Unakoti','Sepahijala'], culturalHighlights:['Neermahal Lake Water Palace','Unakoti Rock-Cut Reliefs','Ujjayanta Palace Heritage'], bestTimeSource:'India Meteorological Department calendar', language:'Bengali, Kokborok', bestSeason:'Oct–Mar', climate:'Tropical — humid, heavy monsoon',                      avgBudget:{budget:800,mid:2200,luxury:5500},  topTags:['palaces','temples','wildlife','bamboo','culture'],       coordinates:{lat:23.9408,lng:91.9882}, featured:false, rating:4.2, reviewCount:1900 },
  { slug:'arunachal-pradesh', name:'Arunachal Pradesh', type:'state', tagline:'Dawn-Lit Mountains', region:'northeast', capital:'Itanagar',            popularCities:['Tawang','Ziro Valley','Bomdila','Itanagar'], culturalHighlights:['Tawang Himalayan Monastery','Ziro Pine Terraces','Sela Pass Alpine Lakes'], bestTimeSource:'India Meteorological Department calendar', language:'Nyishi, Bengali',   bestSeason:'Oct–Apr', climate:'Varies — from subtropical plains to alpine snow',      avgBudget:{budget:1300,mid:3500,luxury:9000},  topTags:['tawang','monasteries','tribes','trekking','permit'],     coordinates:{lat:28.2180,lng:94.7278}, featured:false, rating:4.6, reviewCount:4200 },
  { slug:'delhi',         name:'Delhi',               type:'union_territory', tagline:'Capital of 1000 Years', region:'north', capital:'New Delhi',         popularCities:['Old Delhi','New Delhi','Mehrauli','Nizamuddin'], culturalHighlights:['Humayun\'s Tomb & Qutb Complex','Chandni Chowk Street Cuisine','Lutyens\' Ceremonial Avenues'], bestTimeSource:'India Meteorological Department calendar', language:'Hindi, English',    bestSeason:'Oct–Mar', climate:'Semi-arid — cold foggy winters, hot summers',          avgBudget:{budget:1200,mid:3500,luxury:12000}, topTags:['monuments','food','shopping','history','culture'],       coordinates:{lat:28.6139,lng:77.2090}, featured:true,  rating:4.5, reviewCount:25000 },
  { slug:'andaman-nicobar', name:'Andaman & Nicobar Islands', type:'union_territory', tagline:'Emerald Coral Archipelago', region:'south', capital:'Sri Vijaya Puram (Port Blair)', popularCities:['Port Blair','Swaraj Dweep (Havelock)','Shaheed Dweep (Neil)'], culturalHighlights:['Radhanagar Coastal Sands','Cellular Jail National Memorial','Coral Reef Snorkeling'], bestTimeSource:'India Meteorological Department marine calendar', language:'Hindi, Bengali, Tamil', bestSeason:'Nov–May', climate:'Tropical island — warm sea breezes year-round', avgBudget:{budget:1800,mid:4500,luxury:13000}, topTags:['islands','coral','beaches','diving','history'], coordinates:{lat:11.7401,lng:92.6586}, featured:true, rating:4.8, reviewCount:9400 },
  { slug:'chandigarh',    name:'Chandigarh',          type:'union_territory', tagline:'The Planned Modernist City', region:'north', capital:'Chandigarh',      popularCities:['Sector 1 Capitol Complex','Rock Garden','Sukhna Lake'], culturalHighlights:['UNESCO Le Corbusier Capitol Complex','Nek Chand Rock Garden','Sukhna Lake Promenade'], bestTimeSource:'India Meteorological Department calendar', language:'Hindi, Punjabi, English', bestSeason:'Oct–Mar', climate:'Continental — cool winters, hot summers', avgBudget:{budget:1100,mid:3000,luxury:8500}, topTags:['architecture','gardens','lake','urban'], coordinates:{lat:30.7333,lng:76.7794}, featured:false, rating:4.5, reviewCount:6100 },
  { slug:'puducherry',    name:'Puducherry',          type:'union_territory', tagline:'French Quarter by the Bay', region:'south', capital:'Puducherry',      popularCities:['White Town','Auroville','Karaikal'], culturalHighlights:['White Town Franco-Tamil Promenade','Auroville Matrimandir','Promenade Beachfront'], bestTimeSource:'India Meteorological Department calendar', language:'Tamil, French, English', bestSeason:'Oct–Mar', climate:'Tropical coastal — mild winters, warm summers', avgBudget:{budget:1200,mid:3200,luxury:9000}, topTags:['french-quarter','beaches','cafes','heritage'], coordinates:{lat:11.9416,lng:79.8083}, featured:true, rating:4.6, reviewCount:8700 },
  { slug:'lakshadweep',   name:'Lakshadweep',         type:'union_territory', tagline:'Coral Atolls of the Arabian Sea', region:'south', capital:'Kavaratti',   popularCities:['Kavaratti','Agatti','Bangaram'], culturalHighlights:['Turquoise Coral Lagoons','Bangaram Atoll Snorkeling','Protected Marine Reefs'], bestTimeSource:'India Meteorological Department marine calendar', language:'Malayalam, Mahl', bestSeason:'Oct–May', climate:'Equatorial maritime — calm seas Oct–May', avgBudget:{budget:2500,mid:5500,luxury:15000}, topTags:['atolls','lagoons','diving','islands'], coordinates:{lat:10.5667,lng:72.6417}, featured:false, rating:4.8, reviewCount:2300 },
  { slug:'dadra-nagar-haveli-daman-diu', name:'Dadra & Nagar Haveli and Daman & Diu', type:'union_territory', tagline:'Coastal Forts & Forest Valleys', region:'west', capital:'Daman', popularCities:['Daman','Diu','Silvassa'], culturalHighlights:['Diu Portuguese Sea Fort','Nagoa Beachfront','Silvassa Lion Safari & Gardens'], bestTimeSource:'India Meteorological Department calendar', language:'Gujarati, Hindi, Marathi', bestSeason:'Nov–Mar', climate:'Coastal tropical — comfortable winters', avgBudget:{budget:1000,mid:2800,luxury:7000}, topTags:['forts','coast','beaches','quiet'], coordinates:{lat:20.3974,lng:72.8328}, featured:false, rating:4.3, reviewCount:2900 },
].map((state) => ({
  ...state,
  description: state.description || `${state.tagline}. Explore ${state.popularCities.join(', ')} — ${state.climate}`,
  ...(EDITORIAL_STATE_MEDIA[state.slug] || {}),
  providerSource: EDITORIAL_STATE_MEDIA[state.slug] ? 'unsplash' : 'seed',
  dataStatus: 'static_editorial',
}));

const HOTELS = [
  { name:'Rambagh Palace',           stateSlug:'rajasthan',     city:'Jaipur',    category:'luxury',    pricePerNight:35000, description:'Former royal residence of the Maharaja of Jaipur, now a stunning Taj hotel with 78 opulent rooms.', amenities:['Pool','Spa','5 Restaurants','Bar','Wi-Fi','Butler','Tennis','Croquet'], rating:4.9, reviewCount:2100, location:{type:'Point',coordinates:[75.8235,26.8904]}, isFeatured:true },
  { name:'Hotel Pearl Palace',       stateSlug:'rajasthan',     city:'Jaipur',    category:'budget',    pricePerNight:1200,  description:'Beloved budget gem near Hawa Mahal. Award-winning rooftop cafe, artistic decor, family-run warmth.',  amenities:['Wi-Fi','Rooftop Cafe','Hot Water','24h Reception','Travel Desk'], rating:4.6, reviewCount:3400, location:{type:'Point',coordinates:[75.8289,26.9124]} },
  { name:'Taj Lake Palace',          stateSlug:'rajasthan',     city:'Udaipur',   category:'luxury',    pricePerNight:42000, description:'Iconic 18th-century marble palace floating on Lake Pichola. Accessible only by boat. Pure magic.',         amenities:['Pool','Spa','3 Restaurants','Bar','Boat Transfer','Yoga','Butler'], rating:4.9, reviewCount:1850, location:{type:'Point',coordinates:[73.6802,24.5748]}, isFeatured:true },
  { name:'Zostel Jaipur',            stateSlug:'rajasthan',     city:'Jaipur',    category:'hostel',    pricePerNight:450,   description:'India\'s top hostel chain. Social spaces, rooftop, events. Great location in Pink City.',                 amenities:['Wi-Fi','Locker','Rooftop','Common Room','Laundry'], rating:4.5, reviewCount:5600, location:{type:'Point',coordinates:[75.8150,26.9221]} },
  { name:'Kumarakom Lake Resort',    stateSlug:'kerala',        city:'Kumarakom', category:'resort',    pricePerNight:18000, description:'Luxury heritage resort on Vembanad Lake. Traditional Kerala architecture, private pool villas.',            amenities:['Infinity Pool','Ayurveda Spa','Houseboat','Restaurant','Yoga','Wi-Fi'], rating:4.8, reviewCount:1200, location:{type:'Point',coordinates:[76.4260,9.6169]}, isFeatured:true },
  { name:'Fragrant Nature Cochin',   stateSlug:'kerala',        city:'Kochi',     category:'mid-range', pricePerNight:4500,  description:'Boutique hotel near Fort Kochi with excellent backwater views and authentic Kerala cuisine restaurant.',     amenities:['Pool','Restaurant','Wi-Fi','AC','Room Service','Parking'], rating:4.4, reviewCount:890, location:{type:'Point',coordinates:[76.2673,9.9312]} },
  { name:'Zostel Manali',            stateSlug:'himachal-pradesh', city:'Manali', category:'hostel',    pricePerNight:500,   description:'Old Manali Road location with mountain views, bonfire evenings, and adventure activity desk.',              amenities:['Wi-Fi','Bonfire','Mountain View','Common Room','Lockers'], rating:4.4, reviewCount:4200, location:{type:'Point',coordinates:[77.1892,32.2432]} },
  { name:'The Himalayan',            stateSlug:'himachal-pradesh', city:'Manali', category:'luxury',    pricePerNight:12000, description:'5-star mountain resort with spa, heated pool, and panoramic valley views. Heritage-style architecture.',   amenities:['Heated Pool','Spa','Restaurant','Bar','Fireplace','Valley View'], rating:4.7, reviewCount:650, location:{type:'Point',coordinates:[77.1909,32.2396]} },
  { name:'Taj Ganges',               stateSlug:'uttar-pradesh', city:'Varanasi',  category:'luxury',    pricePerNight:15000, description:'Elegant riverside hotel. Ganga Kinare restaurant, Jiva Spa, and heritage boat for Ganges sunrise ritual.',  amenities:['Pool','Spa','Restaurant','Heritage Boat','Wi-Fi','Yoga'], rating:4.8, reviewCount:980, location:{type:'Point',coordinates:[83.0116,25.3176]} },
  { name:'Hotel Alka',               stateSlug:'uttar-pradesh', city:'Varanasi',  category:'budget',    pricePerNight:1500,  description:'Heritage budget property overlooking the Ganges ghats. Clean rooms, rooftop with ghat views.',              amenities:['Wi-Fi','Ghat View','Hot Water','Room Service'], rating:4.2, reviewCount:2100, location:{type:'Point',coordinates:[83.0121,25.3098]} },
  { name:'Lemon Tree Hotel Calangute',stateSlug:'goa',          city:'Calangute', category:'mid-range', pricePerNight:6500,  description:'5-min walk to Calangute Beach. Modern rooms, pool bar, beach loungers on hire.',                            amenities:['Pool','Restaurant','Bar','Wi-Fi','AC','Beach Access'], rating:4.4, reviewCount:2300, location:{type:'Point',coordinates:[73.7548,15.5419]} },
  { name:'Park Hyatt Goa',           stateSlug:'goa',           city:'Cavelossim',category:'luxury',    pricePerNight:22000, description:'Award-winning beachfront resort on South Goa\'s Cavelossim Beach. Portuguese-influenced architecture.',    amenities:['Beachfront','3 Pools','Spa','4 Restaurants','Kids Club','Tennis'], rating:4.8, reviewCount:1650, location:{type:'Point',coordinates:[73.9458,15.1608]}, isFeatured:true },
  { name:'Conrad Pune',              stateSlug:'maharashtra',   city:'Pune',      category:'luxury',    pricePerNight:14500, description:'Art Deco luxury hotel in Koregaon Park, Pune featuring curated dining, temperature-controlled pool, and full-service spa.', amenities:['Pool','Spa','Fine Dining','Wi-Fi','Fitness Center','Valet'], rating:4.8, reviewCount:1420, location:{type:'Point',coordinates:[73.8845,18.5362]}, isFeatured:true },
  { name:'The O Hotel Pune',         stateSlug:'maharashtra',   city:'Pune',      category:'mid-range', pricePerNight:5800,  description:'Contemporary boutique hotel in Koregaon Park, Pune with a rooftop lounge, spa, and quick access to Aga Khan Palace.', amenities:['Pool','Spa','Rooftop Bar','Wi-Fi','AC','Restaurant'], rating:4.5, reviewCount:980, location:{type:'Point',coordinates:[73.8935,18.5373]} },
  { name:'Zostel Pune',              stateSlug:'maharashtra',   city:'Pune',      category:'hostel',    pricePerNight:750,   description:'Backpacker-friendly hostel in Viman Nagar, Pune with vibrant common lounges, coworking corners, and clean dorms.', amenities:['Wi-Fi','Common Room','Lockers','Cafe','Laundry'], rating:4.4, reviewCount:1650, location:{type:'Point',coordinates:[73.9143,18.5529]} },
  { name:'The Taj Mahal Palace Mumbai', stateSlug:'maharashtra',city:'Mumbai',    category:'luxury',    pricePerNight:32000, description:'Landmark waterfront palace overlooking the Gateway of India and Arabian Sea, blending heritage elegance with world-class hospitality.', amenities:['Sea View','Pool','Spa','Restaurants','Wi-Fi','Butler'], rating:4.9, reviewCount:6400, location:{type:'Point',coordinates:[72.8333,18.9217]}, isFeatured:true },
  { name:'The Imperial New Delhi',   stateSlug:'delhi',         city:'New Delhi', category:'luxury',    pricePerNight:24000, description:'Iconic heritage hotel on Janpath, New Delhi with museum-grade art collections, lush gardens, and tranquil spa suites.', amenities:['Pool','Spa','Fine Dining','Wi-Fi','Garden','Butler'], rating:4.8, reviewCount:3100, location:{type:'Point',coordinates:[77.2194,28.6256]}, isFeatured:true },
  { name:'The Leela Palace Bengaluru', stateSlug:'karnataka',   city:'Bengaluru', category:'luxury',    pricePerNight:21000, description:'Regal Mysore-inspired palace hotel in Bengaluru with landscaped gardens, lagoon pool, and fine dining.', amenities:['Pool','Spa','Fine Dining','Wi-Fi','Bar','Valet'], rating:4.8, reviewCount:2750, location:{type:'Point',coordinates:[77.6484,12.9606]} },
  { name:'Aloha on the Ganges',      stateSlug:'uttarakhand',   city:'Rishikesh', category:'resort',    pricePerNight:6800,  description:'Serene riverside resort near Laxman Jhula overlooking the fast-flowing Ganges with yoga decks and mountain vistas.', amenities:['River View','Pool','Yoga','Spa','Wi-Fi','Restaurant'], rating:4.6, reviewCount:1900, location:{type:'Point',coordinates:[78.3230,30.1259]} },
];

const PLACES = [
  { name:'Amber Fort',               stateSlug:'rajasthan',     cityName:'Jaipur',   type:'Heritage',   description:'A 16th-century sandstone and marble fortress overlooking Maota Lake with ornate courtyards and Sheesh Mahal.', distFromCity:11, visitTime:'3 hours',  entryFee:{adult:200,child:100,foreign:550},  openingHours:{open:'08:00',close:'17:30'}, rating:4.8, reviewCount:8900, tips:['Visit before 9AM to avoid crowds','Take the elephant ride up or walk the ramp','Light & Sound show at 7:30PM is spectacular'], location:{type:'Point',coordinates:[75.8513,26.9855]}, featured:true },
  { name:'Hawa Mahal',               stateSlug:'rajasthan',     cityName:'Jaipur',   type:'Heritage',   description:'The iconic five-storey Palace of Winds built with 953 honeycomb jharokha windows in the heart of Pink City.', distFromCity:0,  visitTime:'1.5 hours',entryFee:{adult:50,child:20,foreign:200},   openingHours:{open:'09:00',close:'17:00'}, rating:4.6, reviewCount:6700, tips:['Best photographed from the tea shop across the street','Early morning light is golden'], location:{type:'Point',coordinates:[75.8267,26.9239]}, featured:true },
  { name:'City Palace Jaipur',       stateSlug:'rajasthan',     cityName:'Jaipur',   type:'Heritage',   description:'A sprawling complex of royal courtyards, museums, and Chandra Mahal blending Rajput and Mughal architecture.', distFromCity:1,  visitTime:'2.5 hours',entryFee:{adult:700,child:300,foreign:2500}, openingHours:{open:'09:30',close:'17:00'}, rating:4.7, reviewCount:7200, tips:['Combine with Jantar Mantar next door','Royal family still lives in part of the palace'], location:{type:'Point',coordinates:[75.8235,26.9255]}, featured:true },
  { name:'Sam Sand Dunes',           stateSlug:'rajasthan',     cityName:'Jaisalmer',type:'Adventure',  description:'Sweeping golden dunes on the edge of the Thar Desert famous for sunset camel safaris and desert camps.', distFromCity:42, visitTime:'3 hours',  entryFee:{adult:0},                          rating:4.7, reviewCount:4500, tips:['Book camel safari in advance','Sunset is magical — arrive 30min early','Stay overnight in desert camp for stargazing'], location:{type:'Point',coordinates:[70.5831,26.8914]}, featured:true },
  { name:'Taj Mahal',                stateSlug:'uttar-pradesh', cityName:'Agra',     type:'Heritage',   description:'UNESCO World Heritage ivory-white marble mausoleum on the southern bank of the Yamuna River.', distFromCity:0,  visitTime:'3 hours',  entryFee:{adult:50,child:0,foreign:1300},    openingHours:{open:'06:00',close:'18:30',closedOn:['Friday']}, rating:5.0, reviewCount:25000, tips:['Arrive exactly at sunrise (6AM)','Buy fast-track tickets online','Closed on Fridays','Mehtab Bagh gives free view from across Yamuna'], images:['https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1200&q=84'], imageAttributions:[{displayName:'Editorial Agra Taj Mahal photo on Unsplash',url:'https://unsplash.com/?utm_source=roveindia&utm_medium=referral',provider:'unsplash'}], providerSource:'unsplash', dataStatus:'static_editorial', location:{type:'Point',coordinates:[78.0421,27.1751]}, featured:true },
  { name:'Dashashwamedh Ghat',       stateSlug:'uttar-pradesh', cityName:'Varanasi', type:'Spiritual',  description:'Varanasi\'s liveliest riverside ghat along the Ganges, celebrated for its nightly Ganga Aarti ceremony.', distFromCity:0,  visitTime:'2 hours',  rating:4.9, reviewCount:12000, tips:['Ganga Aarti at sunrise (5:30AM) and sunset (7PM) — both unmissable','Boat ride during aarti gives best view','Dress respectfully'], location:{type:'Point',coordinates:[83.0101,25.3098]}, featured:true },
  { name:'Varkala Beach',            stateSlug:'kerala',        cityName:'Varkala',  type:'Beach',      description:'Dramatic red laterite cliffs overlooking the Arabian Sea with cliffside cafes and tranquil sandy coves.', distFromCity:51, visitTime:'3 hours',  rating:4.7, reviewCount:6500, tips:['Cliff-top cafes have great views','Black sand Papanasam Beach is sacred — morning dip is traditional','Avoid monsoon season'], location:{type:'Point',coordinates:[76.7154,8.7379]}, featured:true },
  { name:'Alleppey Backwaters',      stateSlug:'kerala',        cityName:'Alleppey', type:'Scenic',     description:'A serene network of palm-fringed canals, lagoons, and lakes explored aboard traditional Kettuvallam houseboats.', distFromCity:0,  visitTime:'Full day',  rating:4.9, reviewCount:15000, tips:['Book houseboat 2+ months in advance for holiday season','Budget houseboats from ₹4000/night','Sunrise on the water is unforgettable'], location:{type:'Point',coordinates:[76.3388,9.4981]}, featured:true },
  { name:'Eravikulam National Park', stateSlug:'kerala',        cityName:'Munnar',   type:'Wildlife',   description:'High-altitude rolling grasslands in the Western Ghats, home to the endangered Nilgiri Tahr.', distFromCity:15, visitTime:'3 hours',  entryFee:{adult:65,child:25,foreign:250},    openingHours:{open:'07:30',close:'16:00'}, rating:4.6, reviewCount:4200, tips:['Nilgiri Tahr (endangered wild goats) are easily spotted','Neelakurinji blooms once every 12 years'], location:{type:'Point',coordinates:[77.0651,10.1627]}, featured:false },
  { name:'Calangute Beach',          stateSlug:'goa',           cityName:'Calangute',type:'Beach',      description:'North Goa\'s bustling golden stretch known for water sports, beach shacks, and lively sunset energy.', distFromCity:15, visitTime:'2 hours',  rating:4.3, reviewCount:18000, tips:['Busy but lively — best for people watching','Avoid peak Dec–Jan without booking early','Try beach shack seafood for lunch'], location:{type:'Point',coordinates:[73.7548,15.5442]}, featured:false },
  { name:'Basilica of Bom Jesus',    stateSlug:'goa',           cityName:'Old Goa',  type:'Heritage',   description:'Baroque 16th-century UNESCO basilica showcasing Portuguese colonial craftsmanship in Old Goa.', distFromCity:10, visitTime:'1.5 hours',entryFee:{adult:0},                          openingHours:{open:'09:00',close:'18:30'}, rating:4.6, reviewCount:7800, tips:['UNESCO World Heritage Site — free entry','Contains mortal remains of St Francis Xavier','Combine with Se Cathedral next door'], location:{type:'Point',coordinates:[73.9119,15.5009]}, featured:false },
  { name:'Solang Valley',            stateSlug:'himachal-pradesh', cityName:'Manali', type:'Adventure', description:'Scenic alpine meadow framed by glaciers and pine slopes offering paragliding, skiing, and ropeway rides.', distFromCity:14, visitTime:'4 hours',  rating:4.7, reviewCount:8900, tips:['Cable car gives best views','Snow activities Oct–Apr','Paragliding, zorbing, ATV available'], location:{type:'Point',coordinates:[77.1525,32.3196]}, featured:true },
  { name:'Pangong Tso',              stateSlug:'ladakh',        cityName:'Pangong',  type:'Scenic',     description:'High-altitude endorheic salt lake shifting between turquoise and cobalt blue across the Ladakh frontier.', distFromCity:160,visitTime:'4 hours',  entryFee:{adult:400,child:200},              rating:4.9, reviewCount:12000, tips:['Inner Line Permit required — get from Leh','Road can be blocked by snow Apr–May','Stay overnight at Spangmik for magical sunrise','Temperature drops sharply at night'], location:{type:'Point',coordinates:[78.4282,33.7642]}, featured:true },
  { name:'Thiksey Monastery',        stateSlug:'ladakh',        cityName:'Leh',      type:'Spiritual',  description:'Hilltop Tibetan Buddhist monastery of the Gelugpa sect offering sweeping views of the Indus Valley.', distFromCity:19, visitTime:'2 hours',  rating:4.8, reviewCount:5400, tips:['Morning puja at 6AM is incredible — arrive early','12-storey monastery resembles Potala Palace','Photography permitted'], location:{type:'Point',coordinates:[77.6686,33.8312]}, featured:false },
  { name:'Golden Temple',            stateSlug:'punjab',        cityName:'Amritsar', type:'Spiritual',  description:'Sri Harmandir Sahib, the holiest Sikh shrine, gleaming in gold at the center of the sacred Amrit Sarovar.', distFromCity:0,  visitTime:'3 hours',  entryFee:{adult:0},                          openingHours:{open:'00:00',close:'23:59'}, rating:5.0, reviewCount:30000, tips:['Open 24 hours — 3AM is most peaceful','Cover head and remove shoes before entering','Free langar (community meal) feeds 100,000 people daily','Beating Retreat at Wagah Border at sunset is 30km away'], images:['https://images.unsplash.com/photo-1609947017136-9daf32a5eb16?auto=format&fit=crop&w=1200&q=84'], imageAttributions:[{displayName:'Editorial Amritsar Golden Temple photo on Unsplash',url:'https://unsplash.com/?utm_source=roveindia&utm_medium=referral',provider:'unsplash'}], providerSource:'unsplash', dataStatus:'static_editorial', location:{type:'Point',coordinates:[74.8765,31.6200]}, featured:true },
  { name:'Hampi Virupaksha Temple',  stateSlug:'karnataka',     cityName:'Hampi',    type:'Spiritual',  description:'Ancient 7th-century riverside temple complex at the heart of Hampi\'s boulder-strewn Vijayanagara ruins.', distFromCity:0,  visitTime:'2 hours',  entryFee:{adult:0,foreign:250},              openingHours:{open:'06:00',close:'20:30'}, rating:4.8, reviewCount:9200, tips:['Still an active temple','Morning aarti at 6AM','Cross the river by coracle for unique Hampi view'], location:{type:'Point',coordinates:[76.4619,15.3352]}, featured:true },
  { name:'Shaniwar Wada',            stateSlug:'maharashtra',   cityName:'Pune',     type:'Heritage',   description:'Historic 18th-century Peshwa fortification in central Pune featuring massive teak gateways, lotus fountain ruins, and evening light shows.', distFromCity:0, visitTime:'2 hours', entryFee:{adult:25,child:0,foreign:300}, openingHours:{open:'09:30',close:'17:30'}, rating:4.4, reviewCount:11400, tips:['Walk the upper ramparts for old-city views','Visit early evening for the Marathi/English sound-and-light show'], location:{type:'Point',coordinates:[73.8553,18.5196]}, featured:true },
  { name:'Aga Khan Palace',          stateSlug:'maharashtra',   cityName:'Pune',     type:'Heritage',   description:'1892 Italian-arch palace in Pune surrounded by sprawling manicured lawns and an archive chronicling India\'s freedom movement.', distFromCity:6, visitTime:'1.5 hours', entryFee:{adult:25,child:10,foreign:300}, openingHours:{open:'09:00',close:'17:30'}, rating:4.6, reviewCount:7600, tips:['Allow time for the photography gallery','Quiet shaded gardens make morning visits ideal'], location:{type:'Point',coordinates:[73.9015,18.5525]}, featured:false },
  { name:'Sinhagad Fort',            stateSlug:'maharashtra',   cityName:'Pune',     type:'Adventure',  description:'Hilltop Maratha fortress perched at 1,312m in the Sahyadri ranges south of Pune, beloved for sunrise treks and misty valley panoramas.', distFromCity:35, visitTime:'3.5 hours', entryFee:{adult:0}, openingHours:{open:'06:00',close:'18:00'}, rating:4.7, reviewCount:14200, tips:['Start trekking before 6:30 AM to beat midday sun','Try hot pitla bhakri and curd at hilltop stalls'], location:{type:'Point',coordinates:[73.7559,18.3663]}, featured:false },
  { name:'Ajanta Caves',             stateSlug:'maharashtra',   cityName:'Aurangabad', type:'Heritage', description:'UNESCO World Heritage horseshoe-shaped gorge housing 30 rock-cut Buddhist cave monuments famous for ancient fresco paintings.', distFromCity:100, visitTime:'4 hours', entryFee:{adult:40,foreign:600}, openingHours:{open:'09:00',close:'17:00',closedOn:['Monday']}, rating:4.9, reviewCount:9500, tips:['Closed on Mondays','Use the eco-shuttle from the visitor center','Carry a small flashlight for viewing cave murals'], location:{type:'Point',coordinates:[75.7033,20.5519]}, featured:true },
  { name:'Ellora Caves',             stateSlug:'maharashtra',   cityName:'Aurangabad', type:'Heritage', description:'Monumental UNESCO rock-cut temple complex uniting Buddhist, Hindu, and Jain sanctuaries, anchored by the monolithic Kailasa Temple.', distFromCity:30, visitTime:'4 hours', entryFee:{adult:40,foreign:600}, openingHours:{open:'06:00',close:'18:00',closedOn:['Tuesday']}, rating:4.9, reviewCount:11800, tips:['Closed on Tuesdays','Start at Cave 16 (Kailasa Temple) early in the morning'], location:{type:'Point',coordinates:[75.1790,20.0268]}, featured:true },
  { name:'Gateway of India',         stateSlug:'maharashtra',   cityName:'Mumbai',   type:'Heritage',   description:'Iconic basalt triumphal arch overlooking Mumbai Harbour at Apollo Bunder, framed by bustling promenades and ferries to Elephanta Caves.', distFromCity:0, visitTime:'1 hour', entryFee:{adult:0}, rating:4.6, reviewCount:32000, tips:['Best visited at sunrise for soft harbour light and quieter photos','Catch Elephanta Island ferries right beside the monument'], location:{type:'Point',coordinates:[72.8347,18.9220]}, featured:true },
  { name:'Humayun\'s Tomb',          stateSlug:'delhi',         cityName:'New Delhi',type:'Heritage',   description:'UNESCO 16th-century charbagh garden tomb crafted in red sandstone and marble that inspired Mughal architecture across India.', distFromCity:4, visitTime:'2 hours', entryFee:{adult:40,foreign:600}, openingHours:{open:'06:00',close:'18:00'}, rating:4.8, reviewCount:16800, tips:['Pair your visit with adjacent Sunder Nursery gardens','Golden hour around 4:30 PM highlights the sandstone facade'], location:{type:'Point',coordinates:[77.2507,28.5933]}, featured:true },
  { name:'Laxman Jhula & Ganga Aarti', stateSlug:'uttarakhand', cityName:'Rishikesh', type:'Spiritual', description:'Sacred Himalayan riverfront known for suspension bridges over the emerald Ganges, ashram lanes, and evening Triveni Ghat Ganga Aarti.', distFromCity:3, visitTime:'3 hours', entryFee:{adult:0}, rating:4.7, reviewCount:13500, tips:['Reach Triveni Ghat by 5:30 PM for evening Ganga Aarti','Explore riverside cafes along Tapovan'], location:{type:'Point',coordinates:[78.3299,30.1264]}, featured:false },
];

const SEED_GUIDES = [
  {
    name: 'Raghavendra Singh',
    email: 'raghav.guide@roveindia.example',
    stateSlug: 'rajasthan',
    city: 'Jaipur',
    serviceType: 'Heritage & Architecture',
    languages: ['English', 'Hindi', 'French'],
    pricePerDay: 2400,
    rating: 4.9,
    isVerified: true,
    isPremium: true,
    bio: 'Licensed Rajasthan heritage storyteller specializing in Amber Fort, Old Jaipur stepwells, and Rajputana culinary walks.',
  },
  {
    name: 'Meera Menon',
    email: 'meera.guide@roveindia.example',
    stateSlug: 'kerala',
    city: 'Kochi',
    serviceType: 'Backwaters & Culture',
    languages: ['English', 'Malayalam', 'Hindi'],
    pricePerDay: 2100,
    rating: 4.8,
    isVerified: true,
    isPremium: false,
    bio: 'Fort Kochi local historian leading spice-market walks, backwater village visits, and Kathakali backstage introductions.',
  },
  {
    name: 'Tenzin Dorje',
    email: 'tenzin.guide@roveindia.example',
    stateSlug: 'ladakh',
    city: 'Leh',
    serviceType: 'Mountain & Monastery Expeditions',
    languages: ['English', 'Hindi', 'Ladakhi'],
    pricePerDay: 3200,
    rating: 4.9,
    isVerified: true,
    isPremium: true,
    bio: 'High-altitude expedition guide covering Ladakh monasteries, Nubra Valley passes, and acclimatization-first Pangong routes.',
  },
  {
    name: 'Asha Deshmukh',
    email: 'asha.guide@roveindia.example',
    stateSlug: 'maharashtra',
    city: 'Pune',
    serviceType: 'Heritage & Sahyadri Forts',
    languages: ['English', 'Marathi', 'Hindi'],
    pricePerDay: 2200,
    rating: 4.8,
    isVerified: true,
    isPremium: false,
    bio: 'Pune historian and Sahyadri trekker leading old-town Peshwa heritage walks, Shaniwar Wada tours, and Sinhagad sunrise trails.',
  },
  {
    name: 'Rohan Naik',
    email: 'rohan.guide@roveindia.example',
    stateSlug: 'goa',
    city: 'Panaji',
    serviceType: 'Coastal Culture & Spice Walks',
    languages: ['English', 'Konkani', 'Hindi'],
    pricePerDay: 1900,
    rating: 4.7,
    isVerified: true,
    isPremium: false,
    bio: 'Fontainhas Latin Quarter storyteller guiding Indo-Portuguese architecture walks, Old Goa heritage churches, and Ponda spice farms.',
  },
];

async function seedDatabase({ disconnect = false } = {}) {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/travelguide';
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(uri);
  }

  await Promise.all([
    State.deleteMany({}),
    Place.deleteMany({}),
    Hotel.deleteMany({}),
    Guide.deleteMany({}),
  ]);

  const seedEmails = SEED_GUIDES.map((g) => g.email);
  await User.deleteMany({ email: { $in: seedEmails } });

  await State.insertMany(STATES);
  await Hotel.insertMany(HOTELS);
  const insertedPlaces = await Place.insertMany(PLACES);

  // Link nearby places within the same state
  const byState = {};
  for (const place of insertedPlaces) {
    if (!byState[place.stateSlug]) byState[place.stateSlug] = [];
    byState[place.stateSlug].push(place._id);
  }
  await Promise.all(
    insertedPlaces.map((place) => {
      const others = (byState[place.stateSlug] || []).filter((id) => !id.equals(place._id)).slice(0, 3);
      return others.length ? Place.updateOne({ _id: place._id }, { $set: { nearbyPlaces: others } }) : null;
    }),
  );

  const defaultPass = await bcrypt.hash('GuideSeed#2026', 10);
  for (const g of SEED_GUIDES) {
    const user = await User.create({
      name: g.name,
      email: g.email,
      password: defaultPass,
      role: 'guide',
      isVerified: true,
    });
    await Guide.create({
      userId: user._id,
      stateSlug: g.stateSlug,
      city: g.city,
      serviceType: g.serviceType,
      languages: g.languages,
      pricePerDay: g.pricePerDay,
      rating: g.rating,
      isVerified: g.isVerified,
      isPremium: g.isPremium,
      bio: g.bio,
    });
  }

  if (disconnect) {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  seedDatabase({ disconnect: true })
    .then(() => {
      console.log(`✅ Seeded ${STATES.length} states, ${HOTELS.length} hotels, ${PLACES.length} places, ${SEED_GUIDES.length} verified guides`);
    })
    .catch((err) => {
      console.error('❌ Seed error:', err.message);
      process.exit(1);
    });
}

module.exports = {
  STATES,
  HOTELS,
  PLACES,
  SEED_GUIDES,
  seedDatabase,
};
