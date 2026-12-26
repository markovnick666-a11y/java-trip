// План поездки. Время в минутах от полуночи по местному времени точки; off: сдвиг от UTC (Ява 7, Бали 8).
const h = (hour, min = 0) => hour * 60 + min;
// Фото: Wikimedia Commons. [файл, автор, лицензия, что на снимке]
const PHOTOS = {
  ferry: ['4d', 'Bali-Strait Indonesia KMP-Gilimanuk-01.jpg', 'CEphoto, Uwe Aranas', 'CC BY-SA 3.0', 'Паром в Балийском проливе'],
  strait: ['c2', 'Prom ze wschodniej Jawy na Bali, 20220821 1105 9802.jpg', 'Jakub Hałun', 'CC BY-SA 4.0', 'Паром Ява – Бали'],
  baluran: ['b4', 'Golden hour at bekol savannah.jpg', 'Candra Firmansyah', 'CC BY-SA 4.0', 'Саванна Бекол'],
  forest: ['08', 'De Djawatan Benculuk Forest, Banyuwangi.jpg', 'Jeremyyohanes2', 'CC BY-SA 4.0', 'Лес De Djawatan'],
  tempong: ['b7', 'Nasi tempong ikan goreng 1.jpg', 'Gunawan Kartapranata', 'CC BY-SA 4.0', 'Наси-темпонг, блюдо Баньюванги'],
  west: ['37', 'Modern Surabaya Barat.jpg', 'Ya, saya inBaliTimur', 'CC BY-SA 2.0', 'Запад Сурабаи'],
  night: ['6b', 'Surabaya city at night.jpg', 'Everyone Sinks Starco', 'CC BY-SA 2.0', 'Вечерняя Сурабая'],
  majapahit: ['55', 'Hotel Majapahit, 2025 (02).jpg', 'Bahnfrend', 'CC BY-SA 4.0', 'Hotel Majapahit'],
  tank: ['ef', 'GWM Tank 500 Hi4-T Sky Black.jpg', 'Ethan Llamas', 'CC BY-SA 4.0', 'GWM Tank 500'],
  cangar: ['51', 'Cangar, East Java, Indonesia.jpg', 'Ninjas.iqbal', 'CC BY-SA 4.0', 'Дорога у Чангара'],
  angkut: ['2a', 'Chevrolet Deluxe, Museum Angkut, Batu, Indonesia, 2017-10-01.jpg', 'Crisco 1492', 'CC BY-SA 4.0', 'Museum Angkut'],
  malang: ['c2', 'Tugu Kota Malang (3).jpg', 'Ulumarifah', 'CC BY-SA 4.0', 'Площадь Тугу, Маланг'],
  giraffe: ['1a', 'Taman Safari Prigen, Jawa Timur.jpg', 'brigitta', 'CC BY-SA 4.0', 'Taman Safari Prigen'],
  village: ['03', 'Cemoro Lawang from Mount Penanjakan.jpg', 'Hugo van den Bos', 'CC BY 2.0', 'Деревня у края кальдеры Бромо'],
  bromo: ['d0', 'Gunung Bromo sunrise - Indonesia.jpg', 'Thomas Fuhrmann', 'CC BY-SA 4.0', 'Бромо на рассвете'],
  batok: ['ee', 'Batok, view from Bromo volcano, Java, Indonesia, 20220820 0539 9409.jpg', 'Jakub Hałun', 'CC BY-SA 4.0', 'Гора Баток'],
  chicken: ['db', 'Ayam Bakar Bali.jpg', 'Herryz', 'CC BY-SA 4.0', 'Аям-бакар, курица на углях'],
  bali: ['2d', 'Jatiluwih rice terraces SF0002.jpg', 'Stefan Fussan', 'CC BY-SA 3.0', 'Рисовые террасы, Бали'],
  waterfall: ['10', 'Madakaripura Waterfall.jpg', 'Christography82', 'CC BY-SA 4.0', 'Водопад Мадакарипура'],
};
// kind: road (дорога), sight (место), food (еда), hotel, service, mall
const S = {
  gili: { short: 'Гилиманук', name: 'Паром Гилиманук', kind: 'road', ph: 'ferry', at: [-8.1622, 114.437], off: 8, drive: 180, stay: 240, text: 'Билет купи в Ferizy до выезда: ближе 2 км от порта он не продаётся. На очередь и переправу заложено 4 часа.', url: ['Открыть Ferizy', 'https://www.ferizy.com/'] },
  baluran: { short: 'Балуран', name: 'Сафари в Балуране', kind: 'sight', ph: 'baluran', at: [-7.8418, 114.4399], drive: 60, stay: 150, open: h(7, 30), last: h(14), hours: '07:30–16:00, понедельник закрыт', text: 'Саванна Бекол на своей машине: буйволы, олени, павлины. Билет для иностранца 205 000 рупий, машина 10 000.', alt: 'djawatan', wet: 1 },
  djawatan: { short: 'De Djawatan', name: 'Лес De Djawatan', kind: 'sight', ph: 'forest', at: [-8.4328, 114.2266], stay: 60, open: h(7), last: h(16, 30), hours: '07:00–17:30', text: 'Огромные трембези, заросшие папоротником. Хватает часа.', wet: 1 },
  srengenge: { short: 'Srengenge', name: 'Srengenge Wetan', kind: 'food', ph: 'tempong', at: [-8.2074, 114.3733], drive: 75, stay: 75, open: h(18), last: h(20), hours: '09:00–21:00', text: 'Кухня осинг и наси-темпонг с очень острым самбалом.', tel: '+62 811-3689-060', alt: 'mentari' },
  mentari: { short: 'Mentari', name: 'Mentari Restaurant', kind: 'food', ph: 'tempong', at: [-8.2259, 114.3706], stay: 60, last: h(20, 45), hours: '09:00–21:30', text: 'Рыба на пару, китайская и японская кухня.', tel: '+62 822-8227-7889' },
  dialoog: { short: 'Dialoog', name: 'Dialoog Banyuwangi', kind: 'hotel', ph: 'strait', at: [-8.1833, 114.3858], drive: 10, stay: 0, text: 'Дизайн-отель у моря, несколько минут до парома.', tel: '+62 333 2800999' },
  pakuwon: { short: 'Pakuwon Mall', name: 'Pakuwon Mall', kind: 'mall', ph: 'west', at: [-7.2893, 112.6757], drive: 360, stay: 180, open: h(10), last: h(19), hours: '10:00–22:00', text: 'Крупнейший молл запада Сурабаи, рядом PTC. Новый бесплатный тол Besuki – Paiton открыт только до 16:00.', tel: '+62 31 7393888' },
  soematra: { short: 'de Soematra', name: 'de Soematra 1910', kind: 'food', ph: 'night', at: [-7.2715, 112.7473], drive: 40, stay: 90, open: h(17), last: h(20), hours: '11:30–21:00', text: 'Итальянская кухня в колониальном особняке 1910 года.', tel: '+62 31 5010666', alt: 'dining' },
  dining: { short: 'Dining Club', name: 'Dining Club', kind: 'food', ph: 'night', at: [-7.2733, 112.7466], stay: 90, open: h(11), last: h(21, 30), hours: 'пн–чт до 23:00', text: 'Стейки, паста и пицца, работает допоздна.', tel: '+62 811-3281-166' },
  majapahit: { short: 'Majapahit', name: 'Hotel Majapahit', kind: 'hotel', ph: 'majapahit', at: [-7.2602, 112.7397], drive: 10, stay: 0, text: 'Исторический отель с садами, рядом с сервисом GWM.', tel: '+62 31 5454333' },
  gwm: { short: 'GWM', name: 'Сервис GWM Tank', kind: 'service', ph: 'tank', at: [-7.27, 112.7432], drive: 15, stay: 30, open: h(8, 30), last: h(16), hours: 'пн–сб 08:30–17:00', text: 'Единственный официальный дилер Восточной Явы, Jl. Panglima Sudirman 46–48. Запишись заранее и уточни запчасти.', tel: '+62 31 5481000' },
  tunjungan: { short: 'Tunjungan', name: 'Tunjungan Plaza', kind: 'mall', ph: 'night', at: [-7.2632, 112.7401], drive: 10, stay: 120, open: h(10), last: h(18), hours: '10:00–22:00', text: 'Гуляй, пока делают машину: от сервиса меньше километра.', tel: '+62 31 5311088' },
  ledoyen: { short: 'Ledoyen', name: 'Ledoyen French Dining', kind: 'food', ph: 'night', at: [-7.281, 112.7354], drive: 15, stay: 75, open: h(11), last: h(14), hours: '11:00–15:00 и 17:30–22:00', text: 'Французский обед перед дорогой. Потом забери машину.', tel: '+62 812-3323-8882', alt: 'dining' },
  melati: { short: 'Melati', name: 'Melati, Маланг', kind: 'food', ph: 'malang', at: [-7.9771, 112.6329], drive: 180, stay: 90, open: h(18), hours: 'круглосуточно', text: 'Имперская яванская кухня среди антиквариата Hotel Tugu.', tel: '+62 822-3126-3723' },
  tugu: { short: 'Tugu Malang', name: 'Hotel Tugu Malang', kind: 'hotel', ph: 'malang', at: [-7.9773, 112.6332], drive: 5, stay: 0, text: 'Отель-музей в центре Маланга.', tel: '+62 341 363891' },
  tugu2: { short: 'Tugu Malang', name: 'Hotel Tugu Malang', kind: 'hotel', ph: 'malang', at: [-7.9773, 112.6332], drive: 15, stay: 0, text: 'Вторая ночь в Маланге.', tel: '+62 341 363891' },
  cangar: { short: 'Чангар', name: 'Источники Чангар', kind: 'sight', ph: 'cangar', at: [-7.7417, 112.5344], drive: 75, stay: 120, open: h(8), last: h(13, 45), hours: '08:00–15:00, пятница закрыт', text: 'Природные горячие бассейны в горном лесу, есть VIP. В ливень дорогу закрывают из-за оползней.', alt: 'songgoriti', wet: 1 },
  songgoriti: { short: 'Songgoriti', name: 'Источники Songgoriti', kind: 'sight', ph: 'cangar', at: [-7.8667, 112.494], stay: 120, open: h(9), last: h(19), hours: 'пн–чт 09:00–21:00', text: 'Тёплый комплекс ближе к городу, спокойнее Чангара.', tel: '+62 813-3133-2292' },
  angkut: { short: 'Museum Angkut', name: 'Museum Angkut', kind: 'sight', ph: 'angkut', at: [-7.8791, 112.5187], drive: 45, stay: 150, open: h(12), last: h(18), hours: '12:00–20:00', text: 'Сотни машин и мотоциклов в декорациях городов мира.', tel: '+62 811-3115-0077' },
  oura: { short: 'OURA', name: 'OURA, Маланг', kind: 'food', ph: 'malang', at: [-7.9678, 112.6219], drive: 60, stay: 75, open: h(8), last: h(21), hours: '08:00–22:15', text: 'Стильный ресторан на Jl. Pahlawan Trip.', tel: '+62 819-9355-6000' },
  prigen: { short: 'Taman Safari', name: 'Taman Safari Prigen', kind: 'sight', ph: 'giraffe', at: [-7.7583, 112.6639], drive: 75, stay: 240, open: h(8, 30), last: h(14), hours: '08:30–16:00', text: 'Сафари на своей машине. На праздниках приезжай к открытию.', tel: '+62 343 6743000' },
  jiwa: { short: 'Jiwa Jawa', name: 'Jiwa Jawa, Бромо', kind: 'hotel', ph: 'village', at: [-7.9166, 112.9854], drive: 180, stay: 0, text: 'Новый год у вулкана. Поднимайся до темноты, комнату бронируй заранее.', tel: '+62 822-7202-6000' },
  bromo: { short: 'Бромо', name: 'Рассвет на Бромо', kind: 'sight', ph: 'bromo', at: [-7.9226, 112.9645], drive: 15, stay: 300, open: h(3), last: h(9), text: 'Джип забирает от отеля в 03:00. На своей машине в кальдеру нельзя. Билет онлайн, для иностранца 255 000 рупий.', jeep: 1, wet: 1, url: ['Билеты в парк', 'https://bromotenggersemeru.id/'] },
  ayam: { short: 'Ayam Bakar', name: 'Ayam Bakar Bawangan', kind: 'food', ph: 'chicken', at: [-7.923, 113.0015], drive: 120, stay: 60, open: h(8), last: h(20), hours: '08:00–22:00', text: 'Курица на углях по дороге с Бромо. До неё заложены душ и сборы.', tel: '+62 823-3108-1948' },
  dialoog2: { short: 'Dialoog', name: 'Dialoog Banyuwangi', kind: 'hotel', ph: 'strait', at: [-8.1833, 114.3858], drive: 330, stay: 0, text: 'Ночь перед паромом.', tel: '+62 333 2800999' },
  ketapang: { short: 'Кетапанг', name: 'Паром Кетапанг', kind: 'road', ph: 'strait', at: [-8.1433, 114.4], drive: 15, stay: 150, text: 'Обратный билет тоже заранее. Пик возвращения ждут 3–4 января.', url: ['Открыть Ferizy', 'https://www.ferizy.com/'] },
  home: { short: 'Бали', name: 'Домой, Бали', kind: 'hotel', ph: 'bali', at: [-8.65, 115.2], off: 8, drive: 210, stay: 0, text: 'Конец маршрута.' },
  // Точки, которые можно добавить
  blawan: { short: 'Blawan', name: 'Плато Иджен, источники Blawan', kind: 'sight', ph: 'batok', at: [-7.9873, 114.1744], stay: 75, open: h(8), last: h(16), hours: '08:00–17:00', text: 'Горная дорога через кальдеру Иджена вместо побережья. Крутая и местами разбитая, только в сухую погоду.', wet: 1, noph: 1 },
  citrus: { short: 'Citrus Lee', name: 'Restoran Citrus Lee', kind: 'food', ph: 'night', at: [-7.2907, 112.7349], stay: 100, open: h(18), last: h(21), hours: 'вт–вс 18:00–22:00', text: 'Авторский фьюжн, только ужин. Приедешь в Маланг поздно.', tel: '+62 812-9067-1432' },
  madakaripura: { short: 'Мадакарипура', name: 'Водопад Мадакарипура', kind: 'sight', ph: 'waterfall', at: [-7.8479, 113.0161], stay: 120, open: h(7), last: h(14, 30), text: 'Каньон со стенами воды, вход с гидом. После ливня не ходить.', wet: 1 },
  baluran2: { short: 'Балуран', name: 'Сафари в Балуране', kind: 'sight', ph: 'baluran', at: [-7.8418, 114.4399], stay: 150, open: h(7, 30), last: h(14), hours: '07:30–16:00', text: 'Запасной шанс, если не успел 27-го.', wet: 1 },
};
const DAYS = [
  { title: 'Бали – Баньюванги', ph: 'baluran', go: h(4), off: 8, list: ['gili', 'baluran', 'srengenge', 'dialoog'], more: [] },
  { title: 'Баньюванги – Сурабая', ph: 'west', go: h(7), off: 7, list: ['pakuwon', 'soematra', 'majapahit'], more: [['blawan', 'pakuwon']] },
  { title: 'Сервис и Маланг', ph: 'tank', go: h(8, 15), off: 7, list: ['gwm', 'tunjungan', 'ledoyen', 'melati', 'tugu'], more: [['citrus', 'melati']] },
  { title: 'Источники Бату', ph: 'angkut', go: h(6, 45), off: 7, list: ['cangar', 'angkut', 'oura', 'tugu2'], more: [['songgoriti', 'oura']] },
  { title: 'Новый год у вулкана', ph: 'giraffe', go: h(8), off: 7, list: ['prigen', 'jiwa'], more: [['madakaripura', 'jiwa']] },
  { title: 'Рассвет на Бромо', ph: 'bromo', go: h(2, 45), off: 7, list: ['bromo', 'ayam', 'dialoog2'], more: [['madakaripura', 'dialoog2']] },
  { title: 'Паром и домой', ph: 'bali', go: h(7, 30), off: 7, list: ['ketapang', 'home'], more: [['baluran2', 'ketapang']] },
];
const FIRST_DAY = Date.UTC(2026, 11, 27) / 864e5;
const START_AT = [-8.65, 115.2];
const JEEPS = [['Bromo Jeep Tour, Ngadisari', '+62 853-3776-3806'], ['Slamet Jeep Bromo', '+62 821-4653-3348'], ['Agen Sewa Jeep, Sukapura', '+62 815-5833-3348']];
const JEEP_MSG = 'Halo, saya mau sewa 1 jeep Bromo untuk hari Jumat, 1 Januari 2027: sunrise, kawah, pasir berbisik, dan savana. Jemput di hotel area Cemoro Lawang/Ngadisari. Apakah masih tersedia? Berapa harga totalnya, apakah tiket masuk sudah termasuk, dan berapa DP-nya? Terima kasih.';
for (const id in S) { S[id].id = id; S[id].off ??= 7; }
for (const d of DAYS) d.list.forEach((id, i) => { S[id].after = i ? d.list[i - 1] : null; });
