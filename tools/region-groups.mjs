// Which areas make up each region. Countries not mentioned here use Natural Earth's own areas, such as US states.

// Countries whose small areas are joined into the larger regions people know.
// `by: 'region'` starts from Natural Earth's grouping, `name` gives the English name, and `move` puts single areas elsewhere.
export const GROUPED = {
  ES: { name: { 'Foral de Navarra': 'Navarre', 'País Vasco': 'Basque Country', 'Aragón': 'Aragon', 'Cataluña': 'Catalonia', 'Andalucía': 'Andalusia', 'Castilla y León': 'Castile and León', 'Valenciana': 'Valencian Community', 'Canary Is.': 'Canary Islands', 'Islas Baleares': 'Balearic Islands', 'Castilla-La Mancha': 'Castilla–La Mancha' } },
  FR: { name: { "Provence-Alpes-Côte-d'Azur": "Provence-Alpes-Côte d'Azur", 'Bretagne': 'Brittany', 'Normandie': 'Normandy', 'Corse': 'Corsica', 'Centre-Val de Loire': 'Centre-Val de Loire' }, own: { 'Guyane française': 'GF', 'Martinique': 'MQ', 'Guadeloupe': 'GP', 'Réunion': 'RE', 'Mayotte': 'YT' } },
  IT: { name: { "Valle d'Aosta": 'Aosta Valley', 'Piemonte': 'Piedmont', 'Lombardia': 'Lombardy', 'Trentino-Alto Adige': 'Trentino–South Tyrol', 'Toscana': 'Tuscany', 'Sardegna': 'Sardinia' } },
  PT: { name: { Norte: 'Northern Portugal', 'Norte, Centro': 'Central Portugal', Centro: 'Central Portugal', Lisbon: 'Lisbon Region' }, move: { Madeira: 'Madeira', Azores: 'Azores' } },
  JP: { name: { Kinki: 'Kansai' } },
  PH: { name: { 'Autonomous Region in Muslim Mindanao (ARMM)': 'Bangsamoro', 'Davao (Region XI)': 'Davao', 'Zamboanga Peninsula (Region IX)': 'Zamboanga Peninsula', 'MIMAROPA (Region IV-B)': 'Palawan and Mindoro (MIMAROPA)', 'Dinagat Islands (Region XIII)': 'Caraga (Siargao)', 'Northern Mindanao (Region X)': 'Northern Mindanao', 'SOCCSKSARGEN (Region XII)': 'Soccsksargen', 'Eastern Visayas (Region VIII)': 'Eastern Visayas', 'Central Luzon (Region III)': 'Central Luzon', 'CALABARZON (Region IV-A)': 'Calabarzon', 'Bicol (Region V)': 'Bicol', 'National Capital Region': 'Metro Manila', 'Ilocos (Region I)': 'Ilocos', 'Cagayan Valley (Region II)': 'Cagayan Valley', 'Central Visayas (Region VII)': 'Central Visayas (Cebu, Bohol)', 'Western Visayas (Region VI)': 'Western Visayas (Boracay)', 'Cordillera Administrative Region (CAR)': 'Cordillera' }, move: { Cotabato: null } },
  TH: { name: { Northeastern: 'Isan (Northeast)', Eastern: 'Eastern Thailand', Southern: 'Southern Thailand', Northern: 'Northern Thailand', Western: 'Western Thailand', Central: 'Central Thailand' } },
  VN: { name: { 'Nam Trung Bộ': 'South Central Coast', 'Tây Nguyên': 'Central Highlands', 'Đông Nam Bộ': 'Southeast', 'đồng bằng sông Cửu Long': 'Mekong Delta', 'Tây Bắc': 'Northwest', 'Bắc Trung Bộ': 'North Central Coast', 'Đông Bắc': 'Northeast', 'Đồng Bằng Sông Hồng': 'Red River Delta', 'Ðông B?c': 'Northeast' },
    move: { 'Kon Tum': 'Central Highlands', 'Gia Lai': 'Central Highlands', 'Bình Thuận': 'South Central Coast', 'Ninh Thuận': 'South Central Coast', 'Quảng Nam': 'South Central Coast', 'Đông Nam Bộ': 'Southeast', 'Northeast Vietnam': 'Northeast', 'Red River Delta': 'Red River Delta', Hanoi: 'Red River Delta', 'Lào Cai': 'Northwest', 'Lai Châu': 'Northwest', 'Yên Bái': 'Northwest', 'Cần Thơ': 'Mekong Delta', 'Hậu Giang': 'Mekong Delta' } },
  SI: { name: { 'Obalno-kraška': 'Coastal–Karst', Pomurska: 'Mura', Gorenjska: 'Upper Carniola', 'Goriška': 'Gorizia', Podravska: 'Drava', 'Koroška': 'Carinthia', Savinjska: 'Savinja', Spodnjeposavska: 'Lower Sava', 'Jugovzhodna Slovenija': 'Southeast Slovenia', 'Notranjsko-kraška': 'Littoral–Inner Carniola', Osrednjeslovenska: 'Central Slovenia', Zasavska: 'Central Sava' } },
  MK: { name: { 'Greater Skopje': 'Skopje' }, move: { Strumica: 'Southeastern', Gevgelija: 'Southeastern', Jegunovce: 'Polog', Tearce: 'Polog', Tetovo: 'Polog', 'Vrapčište': 'Polog', Skopje: 'Skopje' } },
  AZ: { name: { 'Ganja-Gazakh Economic Region': 'Ganja–Gazakh', 'Kalbajar-Lachin Economic Region': 'Kalbajar–Lachin', 'Naxçıvan Autonomous Republic': 'Nakhchivan', 'Shaki-Zaqatala Economic Region': 'Shaki–Zaqatala', 'Guba-Khachmaz Economic Region': 'Guba–Khachmaz', 'Aran Economic Region': 'Aran', 'Lankaran Economic Region': 'Lankaran', 'Yukhari Garabakh Economic Region': 'Karabakh', 'Absheron Economic Region': 'Baku and Absheron', 'Daghlig Shirvan Economic Region': 'Shirvan' } },
  LV: { name: { Riga: 'Riga Region' } },
  XK: { name: { 'Đakovica': 'Gjakova', Gnjilane: 'Gjilan', 'Uroševac': 'Ferizaj', 'Kosovska Mitrovica': 'Mitrovica', 'Peć': 'Peja' } },
  MT: { name: { 'Malta Xlokk': 'South and Valletta', 'Malta Majjistral': 'North and Sliema', Gozo: 'Gozo and Comino' } },
  UG: { name: {} }, HU: { name: {} }, GN: { name: { Boke: 'Boké' } }, BF: { name: {} },
  LK: { name: { 'Næ̆gĕnahira paḷāta': 'Eastern', 'Uturu paḷāta': 'Northern', 'Vayamba paḷāta': 'North Western', 'Basnāhira paḷāta': 'Western', 'Dakuṇu paḷāta': 'Southern', 'Sabaragamuva paḷāta': 'Sabaragamuwa', 'Ūva paḷāta': 'Uva', 'Madhyama paḷāta': 'Central', 'Uturumæ̆da paḷāta': 'North Central' } },
  RU: { name: { Siberian: 'Siberia', Northwestern: 'Northwest', Volga: 'Volga', Central: 'Central', 'Far Eastern': 'Far East', Urals: 'Urals' },
    move: { 'Krasnodar Krai': 'South', Rostov: 'South', Astrakhan: 'South', Volgograd: 'South', Adygea: 'South', 'Republic of Adygea': 'South', Kalmykia: 'South', 'Republic of Kalmykia': 'South', 'Stavropol Krai': 'North Caucasus', 'Karachay-Cherkess Republic': 'North Caucasus', 'Kabardino-Balkaria': 'North Caucasus', 'Republic of North Ossetia-Alania': 'North Caucasus', 'Republic of Ingushetia': 'North Caucasus', 'Chechen Republic': 'North Caucasus', 'Republic of Dagestan': 'North Caucasus' } }
};

// Countries grouped by hand. Every area has to be listed. A line starting with # is a heading in the app.
export const BY_HAND = {
  GB: `# Scotland
Highlands and Skye: Highland
Outer Hebrides: Outer Hebrides
Orkney: Orkney Islands
Shetland: Shetland Islands
Aberdeenshire and Moray: Aberdeen, Aberdeenshire, Moray
Perthshire, Dundee and Angus: Perth and Kinross, Dundee, Angus
Fife (St Andrews): Fife
Edinburgh and the Lothians: Edinburgh, East Lothian, Midlothian, West Lothian
Stirling and Falkirk: Stirling, Clackmannanshire, Falkirk
Argyll and Bute: Argyll and Bute
Glasgow and the Clyde Valley: Glasgow, East Dunbartonshire, East Renfrewshire, Inverclyde, North Lanarkshire, Renfrewshire, South Lanarkshire, West Dunbartonshire
Ayrshire and Arran: East Ayrshire, North Ayrshire, South Ayrshire
Dumfries and Galloway: Dumfries and Galloway
Scottish Borders: Scottish Borders
# Wales
Anglesey: Anglesey
Gwynedd (Snowdonia): Gwynedd
North East Wales: Conwy, Denbighshire, Flintshire, Wrexham
Mid Wales: Powys, Ceredigion
Pembrokeshire: Pembrokeshire
Carmarthenshire: Carmarthenshire
Swansea and Gower: Swansea, Neath Port Talbot
South Wales Valleys: Blaenau Gwent, Bridgend, Caerphilly, Merthyr Tydfil, Rhondda Cynon Taf, Torfaen
Cardiff and the Vale: Cardiff, Vale of Glamorgan
Monmouthshire and Newport: Monmouthshire, Newport
# Northern Ireland
Belfast: Belfast
County Antrim (Giant's Causeway): Antrim, Ballymena, Ballymoney, Carrickfergus, Larne, Lisburn, Moyle, Newtownabbey
County Armagh: Armagh, Craigavon
County Down: Ards, Banbridge, Castlereagh, Down, Newry and Mourne, North Down
County Fermanagh: Fermanagh
County Londonderry (Derry): Coleraine, Derry, Limavady, Magherafelt
County Tyrone: Dungannon and South Tyrone, Mid Ulster, Omagh, Strabane
# North West
Cheshire: Cheshire East, Cheshire West and Chester, Halton, Warrington
Cumbria (Lake District): Cumbria
Greater Manchester: Bolton, Bury, Manchester, Oldham, Rochdale, Salford, Stockport, Tameside, Trafford, Wigan
Lancashire: Blackburn with Darwen, Blackpool, Lancashire
Merseyside (Liverpool): Knowsley, Liverpool, Merseyside, Sefton, Wirral
# North East
County Durham: Darlington, Durham
Northumberland: Northumberland
Tees Valley: Hartlepool, Middlesbrough, Redcar and Cleveland, Stockton-on-Tees
Tyne and Wear (Newcastle): Gateshead, Newcastle upon Tyne, North Tyneside, South Tyneside, Sunderland
# Yorkshire and the Humber
East Yorkshire and Hull: East Riding of Yorkshire, Kingston upon Hull
North Yorkshire (York): North Yorkshire, York
South Yorkshire (Sheffield): Barnsley, Doncaster, Rotherham, Sheffield
West Yorkshire (Leeds): Bradford, Calderdale, Kirklees, Leeds, Wakefield
# East Midlands
Derbyshire (Peak District): Derby, Derbyshire
Leicestershire: Leicester, Leicestershire
Lincolnshire: Lincolnshire, North East Lincolnshire, North Lincolnshire
Northamptonshire: Northamptonshire
Nottinghamshire: Nottingham, Nottinghamshire
Rutland: Rutland
# West Midlands
Birmingham and the Black Country: Birmingham, Coventry, Dudley, Sandwell, Solihull, Walsall, Wolverhampton
Herefordshire: Herefordshire
Shropshire: Shropshire, Telford and Wrekin
Staffordshire: Staffordshire, Stoke-on-Trent
Warwickshire: Warwickshire
Worcestershire: Worcestershire
# East of England
Bedfordshire: Bedford, Central Bedfordshire, Luton
Cambridgeshire: Cambridgeshire, Peterborough
Essex: Essex, Southend-on-Sea, Thurrock
Hertfordshire: Hertfordshire
Norfolk: Norfolk
Suffolk: Suffolk
# London
London: Barking and Dagenham, Barnet, Bexley, Brent, Bromley, Camden, Croydon, Ealing, Enfield, Greenwich, Hackney, Hammersmith and Fulham, Haringey, Harrow, Havering, Hillingdon, Hounslow, Islington, Kensington and Chelsea, Kingston upon Thames, Lambeth, Lewisham, London, Merton, Newham, Redbridge, Richmond upon Thames, Southwark, Sutton, Tower Hamlets, Waltham Forest, Wandsworth, Westminster
# South East
Berkshire: Bracknell Forest, Reading, Slough, West Berkshire, Windsor and Maidenhead, Wokingham
Buckinghamshire: Buckinghamshire, Milton Keynes
East Sussex (Brighton): Brighton and Hove, East Sussex
Hampshire: Hampshire, Portsmouth, Southampton
Isle of Wight: Isle of Wight
Kent: Kent, Medway
Oxfordshire: Oxfordshire
Surrey: Surrey
West Sussex: West Sussex
# South West
Bristol: Bristol
Cornwall and Scilly: Cornwall, Isles of Scilly
Devon: Devon, Plymouth, Torbay
Dorset: Bournemouth, Dorset, Poole
Gloucestershire: Gloucestershire, South Gloucestershire
Somerset and Bath: Bath and North East Somerset, North Somerset, Somerset
Wiltshire (Stonehenge): Swindon, Wiltshire`,
  TR: `Marmara (Istanbul): Kırklareli, Edirne, Istanbul, Tekirdağ, Çanakkale, Sakarya, Kocaeli, Yalova, Bursa, Balıkesir, Bilecik
Aegean: İzmir, Aydın, Muğla, Manisa, Denizli, Kütahya, Uşak, Afyonkarahisar
Mediterranean: Antalya, Mersin, Adana, Hatay, Isparta, Burdur, Osmaniye, Kahramanmaraş
Central Anatolia: Ankara, Eskişehir, Çankırı, Sivas, Konya, Karaman, Niğde, Kayseri, Aksaray, Nevşehir, Yozgat, Kırşehir, Kırıkkale
Black Sea: Artvin, Rize, Trabzon, Giresun, Ordu, Samsun, Sinop, Kastamonu, Bartın, Zonguldak, Düzce, Bolu, Karabük, Tokat, Çorum, Amasya, Bayburt, Gümüşhane
Eastern Anatolia: Ardahan, Hakkâri, Iğdır, Ağrı, Van, Kars, Erzincan, Tunceli, Muş, Erzurum, Malatya, Elazığ, Bitlis, Bingöl
Southeastern Anatolia: Şırnak, Mardin, Şanlıurfa, Kilis, Gaziantep, Adıyaman, Diyarbakır, Batman, Siirt`,
  RO: `Transylvania: Cluj, Bistrița-Năsăud, Sălaj, Hunedoara, Covasna, Brașov, Sibiu, Mureș, Harghita, Alba
Banat: Timiș, Caraș-Severin
Crișana: Arad, Bihor
Maramureș: Maramureș, Satu Mare
Bukovina: Suceava
Moldavia: Botoșani, Iași, Vaslui, Galați, Vrancea, Neamț, Bacău
Muntenia: Călărași, Teleorman, Giurgiu, Dâmbovița, Ilfov, Argeș, Prahova, Buzău, Brăila, Ialomița
Oltenia: Mehedinți, Dolj, Olt, Gorj, Vâlcea
Dobruja (Black Sea): Constanța, Tulcea
Bucharest: Bucharest`,
  MD: `North: Briceni, Edineț, Rîșcani, Glodeni, Fălești, Ocnița, Dondușeni, Soroca, Florești, Drochia, Sîngerei, Bălți
Centre: Ungheni, Nisporeni, Hîncești, Rezina, Criuleni, Strășeni, Anenii Noi, Orhei, Telenești, Șoldănești, Ialoveni, Călărași
Chișinău: Chișinău
South: Leova, Cantemir, Cahul, Ștefan Vodă, Căușeni, Cimișlia, Basarabeasca, Taraclia
Gagauzia: Comrat
Transnistria: Camenca, Transnistria, Grigoriopol, Bender`,
  HR: `Istria: Istria
Kvarner and Lika: Primorje-Gorski, Lika-Senj
Northern Dalmatia (Zadar): Zadar, Šibenik-Knin
Split and Hvar: Split-Dalmatia
Dubrovnik: Dubrovnik-Neretva
Zagreb: Zagreb
Central Croatia: Međimurje, Koprivnica-Križevci, Sisak-Moslavina, Karlovac, Varaždin, Krapina-Zagorje, Bjelovar-Bilogora
Slavonia: Virovitica-Podravina, Osijek-Baranja, Brod-Posavina, Vukovar-Syrmia, Požega-Slavonia`,
  MA: `Tangier–Tétouan: Tangier-Tetouan
Oriental: Oriental
Fès–Meknès: Meknès-Tafilalet, Taza-Al Hoceïma-Taounate, Fès-méknas-boulmane
Rabat–Kénitra: Gharb-Chrarda-Béni Hssen, Rabat-Salé-Zemmour-Zaër
Casablanca–El Jadida: Chaouia-Ouardigha, Grand Casablanca, Doukkala Abda
Béni Mellal and the Middle Atlas: Tadla-Azilal
Marrakesh: Marrakesh-Tensift-El Haouz
Agadir and Ouarzazate: Suss-Massa-Draa
Guelmim: Guelmim-Es Semara`,
  NO: `Oslo: Oslo
Akershus: Akershus
Østfold: Østfold
Buskerud: Buskerud
Vestfold: Vestfold
Telemark: Telemark
Innlandet: Hedmark, Oppland
Agder: Aust-Agder, Vest-Agder
Rogaland (Stavanger): Rogaland
Vestland (Bergen): Hordaland, Sogn og Fjordane
Møre og Romsdal: Møre og Romsdal
Trøndelag: Nord-Trøndelag, Sør-Trøndelag
Nordland (Lofoten): Nordland
Troms: Troms
Finnmark: Finnmark
Svalbard: Svalbard`,
  BS: `New Providence (Nassau): New Providence
Grand Bahama: Freeport, West Grand Bahama, East Grand Bahama
Abaco: Central Abaco, South Abaco, North Abaco, Moore's Island
Eleuthera and Harbour Island: Central Eleuthera, North Eleuthera, South Eleuthera, Harbour Island, Spanish Wells
The Exumas: Exuma, Black Point, Ragged Island
Andros: Central Andros, Mangrove Cay, South Andros, North Andros
Bimini and the Berry Islands: Bimini, Berry Islands
Cat Island and San Salvador: Cat Island, San Salvador Island, Rum Cay
Long Island: Long Island
Southern Islands: Inagua, Mayaguana, Acklins, Crooked Island`,
  CV: `Santiago: Tarrafal, Santa Catarina, Ribeira Grande de Santiago, Praia, São Domingos, Santa Cruz, São Miguel, São Salvador do Mundo, São Lourenço dos Órgãos
Sal: Sal
Boa Vista: Boa Vista
São Vicente: São Vicente
Santo Antão: Ribeira Grande, Porto Novo, Paul
Fogo: Santa Catarina do Fogo, Mosteiros, São Filipe
São Nicolau: Ribeira Brava, Tarrafal de São Nicolau
Maio: Maio
Brava: Brava`,
  SC: `Praslin: Grand'Anse Praslin, Baie Sainte Anne
La Digue: La Digue
Outer Islands: Coralline Seychelles
Mahé: *`
};

// Clearer names for single areas, by country.
export const RENAME = {
  DK: { Denmark: 'Capital Region (Copenhagen)', 'Southern Denmark': 'Southern Denmark', 'Central Denmark': 'Central Jutland', 'North Denmark': 'North Jutland' },
  GR: { 'West Macedonia': 'Western Macedonia', 'Centre Macedonia': 'Central Macedonia', 'East Macedonia and Thrace': 'Eastern Macedonia and Thrace', 'Mount Athos': 'Central Macedonia', Thessalia: 'Thessaly', 'West Greece': 'Western Greece', 'South Aegean': 'South Aegean (Santorini, Rhodes)', 'Ionian Islands': 'Ionian Islands (Corfu, Zante)' },
  IE: { 'Dún Laoghaire–Rathdown': 'Dublin', Fingal: 'Dublin', 'South Dublin': 'Dublin' },
  IS: { 'Reykjavík': 'Capital Region (Reykjavík)', Capital: 'Capital Region (Reykjavík)', Austurland: 'East Iceland', Southern: 'South Iceland', 'Southern Peninsula': 'Reykjanes Peninsula', Western: 'West Iceland', Northwestern: 'Northwest Iceland', Northeastern: 'Northeast Iceland (Akureyri)' },
  AU: { 'Jervis Bay Territory': 'New South Wales', 'Lord Howe Island': 'New South Wales', 'Macquarie Island': null, 'Ashmore and Cartier Islands': null, 'Australian Capital Territory': 'Canberra (ACT)' },
  NZ: { 'Auckland Islands': null, 'Campbell Islands': null, 'Antipodes Islands': null, 'Kermadec Islands': null, 'Snares Islands': null, 'Three Kings Islands': null },
  AE: { 'Sayh Mudayrah': null }, CN: { 'Paracel Islands': null }, ML: { Wassoulou: 'Sikasso' }, NL: { Bonaire: '>BQ', 'Sint Eustatius': '>BQ', Saba: '>BQ' },
  PE: { 'Cusco Departament': 'Cusco (Machu Picchu)' }, BR: { Federal: 'Brasília' }, DE: { 'Free Hanseatic Bremen': 'Bremen' }, DO: { Nacional: 'Distrito Nacional' },
  CZ: { 'Plzeň-': 'Plzeň', 'Central Bohemian': 'Central Bohemia', 'South Bohemian': 'South Bohemia', 'South Moravian': 'South Moravia (Brno)', 'Moravian-Silesian': 'Moravia–Silesia' },
  PL: { 'Silesian Voivodeship': 'Silesia', 'Kuyavian-Pomeranian Voivodeship': 'Kuyavia–Pomerania', 'Warmian-Masurian Voivodeship': 'Warmia–Masuria', 'West Pomeranian Voivodeship': 'West Pomerania', 'Lesser Poland Voivodeship': 'Lesser Poland (Kraków)', 'Masovian Voivodeship': 'Masovia (Warsaw)', 'Pomeranian Voivodeship': 'Pomerania (Gdańsk)', 'Lower Silesian Voivodeship': 'Lower Silesia (Wrocław)' },
  MX: { Mexico: 'Mexico City' }, KH: { Kam: 'Kampong Speu' }, SY: { 'Western al-Samadania': 'Quneitra' }, TJ: { 'districts of Republican Subordination': 'Republican Districts' },
  PA: { 'comarca Ngäbe-Buglé': 'Bocas del Toro', 'Ngöbe-Buglé Comarca': 'Ngäbe-Buglé', 'Emberá-Wounaan Comarca': 'Emberá-Wounaan' }, NP: { Bhojpur: 'Koshi' },
  CO: { 'Archipelago of Saint Andréws': 'San Andrés and Providencia' }, PG: { 'of Bougainville': 'Bougainville' }, BM: { 'Saint George': "St George's", 'St. George': "St George's" }, VE: { 'Vargas state': 'La Guaira' },
  US: { 'District of Columbia': 'Washington D.C.' }, CL: { 'Magellan and the Chilean Antarctic': 'Magallanes (Patagonia)' }, BY: {}, UA: { 'Autonomous Republic of Crimea': 'Crimea', Sevastopol: 'Crimea' }
};
