/**
 * Titik ramai, titik macet, dan tempat wisata di Indonesia yang bisa dipilih langsung dari deretan bawah dan dari pencarian.
 *
 * Menambah titik: satu baris `Nama|jenis|lintang,bujur@zoom|Kota|nama lain,nama lain`. Zoom dan nama lain boleh kosong; jenis boleh
 * lebih dari satu: m macet, a alun-alun, b mal dan pasar, w wisata, t terminal, stasiun, pelabuhan, dan bandara. Yang di atas tampil
 * lebih dulu. Kameranya dicari sendiri dari yang terdekat; titik yang belum punya kamera membuka peta macet.
 */
export type Kategori = 'macet' | 'alun' | 'belanja' | 'wisata' | 'stasiun';
export const KATEGORI: readonly Kategori[] = ['macet', 'alun', 'belanja', 'wisata', 'stasiun'];

export interface Titik { nama: string; kat: Kategori[]; lat: number; lng: number; zoom: number; kota: string; lain: string[] }

const KODE: Record<string, Kategori> = { m: 'macet', a: 'alun', b: 'belanja', w: 'wisata', t: 'stasiun' };

const DAFTAR = `
Simpang Gadog|m|-6.6555,106.8593|Jalur Puncak, Bogor|gadog
Puncak|wm|-6.6836,106.9353@12.4|Bogor|puncak bogor,jalur puncak,puncak cisarua
Pasar Cisarua|mb|-6.6801,106.9298|Jalur Puncak, Bogor|cisarua
Simpang Ciawi|m|-6.6562,106.8474|Bogor|exit tol ciawi
Simpang Megamendung|m|-6.6524,106.9097@14.5|Jalur Puncak, Bogor|megamendung
Simpang Taman Safari|m|-6.6877,106.9401|Jalur Puncak, Bogor|
Gunung Mas|wm|-6.7034,106.9719|Puncak, Bogor|agrowisata gunung mas,kebun teh puncak
Puncak Pass|mw|-6.7050,106.9940|Puncak, Bogor|
Taman Safari|w|-6.7202,106.9520|Cisarua, Bogor|taman safari indonesia
Masjid At-Ta'awun|w|-6.6992,106.9874|Puncak, Bogor|at taawun puncak
Malioboro|wbm|-7.7930,110.3658|Yogyakarta|jalan malioboro
Titik Nol Kilometer|wm|-7.8011,110.3648|Yogyakarta|titik nol jogja,km nol jogja
Tugu Jogja|wm|-7.7829,110.3671|Yogyakarta|tugu pal putih
Alun-alun Kidul|aw|-7.8119,110.3632|Yogyakarta|alkid,alun alun selatan jogja,alun alun kidul jogja
Alun-alun Utara|aw|-7.8040,110.3644|Yogyakarta|keraton jogja,alun alun utara jogja,altar
Simpang Semanggi|m|-6.2199,106.8139|Jakarta Selatan|semanggi
Bundaran HI|mw|-6.1950,106.8230|Jakarta Pusat|bundaran hotel indonesia,thamrin
Simpang Lima|am|-6.9903,110.4229|Semarang|simpang lima semarang
Alun-alun Malang|a|-7.9826,112.6308|Malang|alun alun merdeka malang,alun alun tugu
Kayutangan|wm|-7.9773,112.6288|Malang|kampung heritage kayutangan,basuki rahmat malang
Alun-alun Batu|aw|-7.8712,112.5269|Kota Batu|batu malang
Alun-alun Bandung|aw|-6.9218,107.6070|Bandung|masjid raya bandung,asia afrika
Gedung Sate|w|-6.9025,107.6188|Bandung|gasibu
Jalan Braga|w|-6.9172,107.6094|Bandung|braga
Simpang Dago|m|-6.8852,107.6137|Bandung|dago
Gerbang Tol Pasteur|m|-6.8898,107.5718|Bandung|pasteur
Cihampelas Walk|b|-6.8955,107.6053|Bandung|ciwalk,cihampelas
Paris Van Java|b|-6.8893,107.5962|Bandung|pvj,sukajadi
Pasar Lembang|mb|-6.8119,107.6170|Lembang|lembang
Farmhouse Lembang|w|-6.8325,107.6055|Lembang|
The Great Asia Africa|w|-6.8330,107.6042|Lembang|
Floating Market Lembang|w|-6.8186,107.6178|Lembang|
Orchid Forest Cikole|w|-6.7802,107.6373|Lembang|cikole
Tangkuban Parahu|w|-6.7596,107.6098@13.5|Lembang|tangkuban perahu
Trans Studio Mall Bandung|bw|-6.9250,107.6366|Bandung|trans studio bandung,tsm bandung
Bandung Indah Plaza|b|-6.9087,107.6107|Bandung|bip
Pasar Baru Bandung|b|-6.9169,107.6040|Bandung|
Stasiun Bandung|t|-6.9143,107.6021|Bandung|stasiun hall
Terminal Leuwipanjang|t|-6.9457,107.5943|Bandung|leuwi panjang
Kebun Raya Bogor|w|-6.5980,106.7995|Kota Bogor|
Alun-alun Kota Bogor|a|-6.5949,106.7910|Kota Bogor|alun alun bogor
Terminal Baranangsiang|tm|-6.6045,106.8060|Kota Bogor|baranangsiang,tugu kujang
Botani Square|b|-6.6016,106.8068|Kota Bogor|
Sentul|mw|-6.5650,106.8600@13.5|Bogor|sentul city,babakan madang
Cibinong City Mall|b|-6.4841,106.8424|Bogor|cibinong
Jalan Margonda|mb|-6.3725,106.8330|Depok|margonda,margo city
Monas|wa|-6.1754,106.8272|Jakarta Pusat|monumen nasional,lapangan monas
Tugu Pancoran|m|-6.2432,106.8436|Jakarta Selatan|pancoran,patung dirgantara
Simpang Kuningan|m|-6.2382,106.8306|Jakarta Selatan|kuningan jakarta,mampang
Simpang Cawang|m|-6.2465,106.8728|Jakarta Timur|cawang uki
Simpang Tomang|m|-6.1786,106.7957|Jakarta Barat|tomang
Simpang Harmoni|m|-6.1660,106.8203|Jakarta Pusat|harmoni
Simpang Fatmawati|m|-6.2924,106.7926|Jakarta Selatan|fatmawati,tb simatupang
Jalan Sudirman|m|-6.2145,106.8190@14.5|Jakarta Pusat|sudirman jakarta,dukuh atas
SCBD|mb|-6.2262,106.8090|Jakarta Selatan|pacific place
Kemang|m|-6.2604,106.8155@14.5|Jakarta Selatan|kemang raya
Pasar Minggu|mb|-6.2841,106.8443|Jakarta Selatan|
Lebak Bulus|tm|-6.2893,106.7744|Jakarta Selatan|poins square
Simpang Slipi|m|-6.2010,106.7990|Jakarta Barat|slipi
Simpang Grogol|m|-6.1672,106.7885|Jakarta Barat|grogol,simpang roxy
Cililitan|mb|-6.2627,106.8663|Jakarta Timur|pgc
Kalimalang|m|-6.2478,106.9210@14|Jakarta Timur|
Cibubur|mb|-6.3684,106.8940@14.5|Jakarta Timur|cibubur junction
Tanah Abang|bm|-6.1875,106.8133|Jakarta Pusat|pasar tanah abang
Pasar Senen|tb|-6.1744,106.8446|Jakarta Pusat|senen,stasiun senen
Stasiun Gambir|t|-6.1767,106.8306|Jakarta Pusat|gambir
Stasiun Manggarai|t|-6.2102,106.8499|Jakarta Selatan|manggarai
Terminal Pulo Gebang|tm|-6.2131,106.9530|Jakarta Timur|pulogebang
Terminal Kampung Melayu|tm|-6.2246,106.8669|Jakarta Timur|kampung melayu,simpang kampung melayu
Pasar Jatinegara|bm|-6.2153,106.8661|Jakarta Timur|jatinegara,stasiun jatinegara
Terminal Kampung Rambutan|tm|-6.3097,106.8826|Jakarta Timur|kampung rambutan
Blok M|bm|-6.2443,106.7990|Jakarta Selatan|
Kota Tua Jakarta|w|-6.1350,106.8133|Jakarta Barat|kota tua,fatahillah
Glodok|b|-6.1448,106.8130|Jakarta Barat|pecinan jakarta
Mangga Dua|b|-6.1354,106.8247|Jakarta Utara|itc mangga dua
Ancol|w|-6.1251,106.8416@14|Jakarta Utara|taman impian jaya ancol,dufan
Taman Mini Indonesia Indah|w|-6.3025,106.8952|Jakarta Timur|tmii
Ragunan|w|-6.3124,106.8202|Jakarta Selatan|kebun binatang ragunan
Gelora Bung Karno|w|-6.2186,106.8022|Senayan, Jakarta|gbk,senayan
Grand Indonesia|b|-6.1951,106.8203|Jakarta Pusat|plaza indonesia
Senayan City|b|-6.2272,106.7975|Jakarta Selatan|plaza senayan
Kota Kasablanka|b|-6.2233,106.8427|Jakarta Selatan|kokas
Mal Kelapa Gading|b|-6.1574,106.9083|Jakarta Utara|kelapa gading
Central Park Jakarta|b|-6.1773,106.7912|Jakarta Barat|taman anggrek
Pondok Indah Mall|b|-6.2655,106.7845|Jakarta Selatan|pim,pondok indah
Pantai Indah Kapuk|wb|-6.1089,106.7392@14|Jakarta Utara|pik
Bandara Soekarno-Hatta|t|-6.1239,106.6560@14|Tangerang|soetta,cengkareng
AEON Mall BSD|b|-6.3045,106.6437|Tangerang|bsd city
Summarecon Mall Serpong|b|-6.2411,106.6283|Tangerang|sms serpong
Pasar Lama Tangerang|bw|-6.1783,106.6293|Tangerang|
Summarecon Mall Bekasi|b|-6.2260,107.0010|Bekasi|
Alun-alun Kota Bekasi|a|-6.2419,106.9999|Bekasi|alun alun bekasi
Kawah Putih|w|-7.1662,107.4021@13|Ciwidey, Bandung|ciwidey
Ciater|w|-6.7290,107.6560@13.5|Subang|sari ater
Nagreg|m|-7.0232,107.8943@14|Bandung|lingkar nagreg,cagak nagreg
Tanjakan Gentong|m|-7.1169,108.1263@14|Tasikmalaya|gentong
Alun-alun Cianjur|a|-6.8206,107.1403|Cianjur|
Cipanas|mw|-6.7336,107.0417@14|Cianjur|istana cipanas
Pelabuhanratu|w|-6.9875,106.5514@13|Sukabumi|palabuhanratu,pantai karang hawu
Alun-alun Garut|a|-7.2163,107.9012|Garut|
Pantai Pangandaran|w|-7.7002,108.6558@14|Pangandaran|
Alun-alun Kejaksan|a|-6.7095,108.5592|Cirebon|alun alun cirebon
Keraton Kasepuhan|w|-6.7270,108.5715|Cirebon|
Grage Mall|b|-6.7131,108.5519|Cirebon|
Waduk Darma|w|-7.0110,108.4110@13.5|Kuningan|
Alun-alun Indramayu|a|-6.3262,108.3232|Indramayu|
Pantai Anyer|w|-6.0600,105.9050@12.5|Serang|anyer
Pantai Carita|w|-6.2970,105.8385@13|Pandeglang|carita
Pelabuhan Merak|tm|-5.9305,105.9965@14|Cilegon|merak
Alun-alun Serang|a|-6.1172,106.1531|Serang|
Mall of Serang|b|-6.1189,106.1822|Serang|mos serang
Plaza Malioboro|b|-7.7933,110.3661|Yogyakarta|malioboro mall
Pasar Beringharjo|b|-7.7987,110.3664|Yogyakarta|beringharjo
Plaza Ambarrukmo|bm|-7.7822,110.4013|Yogyakarta|amplaz,ambarukmo
Pakuwon Mall Jogja|b|-7.7589,110.3994|Yogyakarta|hartono mall
Jogja City Mall|b|-7.7534,110.3605|Yogyakarta|jcm
Stasiun Tugu|t|-7.7891,110.3634|Yogyakarta|stasiun jogja,stasiun yogyakarta
Terminal Giwangan|t|-7.8343,110.3922|Yogyakarta|giwangan
Simpang Gamping|m|-7.8005,110.3250|Sleman|gamping
Simpang Kartasura|m|-7.5524,110.7422|Sukoharjo|tugu kartasura,kartasura
Candi Prambanan|w|-7.7520,110.4915|Sleman|prambanan
Candi Ratu Boko|w|-7.7705,110.4894|Sleman|
Candi Borobudur|w|-7.6079,110.2038|Magelang|borobudur
Pantai Parangtritis|w|-8.0247,110.3295@14|Bantul|parangtritis
Pantai Baron|w|-8.1289,110.5488@14|Gunungkidul|baron
Pantai Kukup|w|-8.1333,110.5543|Gunungkidul|kukup
Pantai Indrayanti|w|-8.1502,110.6123@14|Gunungkidul|indrayanti
HeHa Sky View|w|-7.8489,110.4783|Gunungkidul|heha
Alun-alun Wonosari|a|-7.9650,110.6030|Gunungkidul|
Kaliurang|w|-7.5990,110.4260@14|Sleman|
Kota Lama Semarang|w|-6.9683,110.4280|Semarang|kota lama
Lawang Sewu|w|-6.9840,110.4107|Semarang|tugu muda
Paragon Mall Semarang|b|-6.9801,110.4131|Semarang|paragon semarang
Pasar Johar|b|-6.9721,110.4248|Semarang|johar
Stasiun Semarang Tawang|t|-6.9645,110.4280|Semarang|tawang
Simpang Bawen|m|-7.2461,110.4343@14|Semarang|bawen,exit tol bawen
Bandungan|w|-7.2228,110.3675@14|Semarang|
Pantura Sayung|m|-6.9417,110.5093@14|Demak|sayung
Alun-alun Demak|a|-6.8948,110.6385|Demak|masjid agung demak
Simpang Tujuh Kudus|am|-6.8063,110.8418|Kudus|alun alun kudus
Alun-alun Tegal|a|-6.8675,109.1376|Tegal|
Alun-alun Pekalongan|a|-6.8907,109.6763|Pekalongan|
Simpang Bumiayu|m|-7.2522,109.0062@14|Brebes|bumiayu
Alun-alun Purwokerto|a|-7.4246,109.2300|Purwokerto|
Baturraden|w|-7.3130,109.2290@14|Banyumas|baturaden
Dieng|w|-7.2050,109.9069@13|Wonosobo|dataran tinggi dieng
Alun-alun Wonosobo|a|-7.3587,109.9030|Wonosobo|
Alun-alun Kebumen|a|-7.6687,109.6518|Kebumen|
Alun-alun Magelang|a|-7.4770,110.2182|Magelang|
Alun-alun Klaten|a|-7.7067,110.6027|Klaten|
Umbul Ponggok|w|-7.6138,110.6358|Klaten|
Stadion Manahan|w|-7.5556,110.8065|Solo|manahan
Pasar Gede Solo|bw|-7.5691,110.8317|Solo|pasar gede
Pasar Klewer|b|-7.5753,110.8267|Solo|alun alun utara solo
Masjid Raya Sheikh Zayed|w|-7.5548,110.8267|Solo|masjid zayed solo
Solo Paragon|b|-7.5625,110.8097|Solo|
The Park Solo Baru|b|-7.5989,110.8168|Sukoharjo|solo baru
Stasiun Solo Balapan|t|-7.5569,110.8214|Solo|balapan
Terminal Tirtonadi|t|-7.5520,110.8190|Solo|tirtonadi
Flyover Palur|m|-7.5676,110.8749|Karanganyar|palur
Tawangmangu|w|-7.6607,111.1311@13.5|Karanganyar|grojogan sewu
Telaga Sarangan|w|-7.6774,111.2182@14|Magetan|sarangan
Alun-alun Madiun|a|-7.6291,111.5167|Madiun|
Alun-alun Pacitan|a|-8.1946,111.1035|Pacitan|
Pantai Klayar|w|-8.2240,110.9482@14|Pacitan|
Jatim Park|w|-7.8886,112.5296|Kota Batu|jatim park 2,museum satwa
Pasar Besar Malang|b|-7.9872,112.6331|Malang|
Malang Town Square|b|-7.9570,112.6187|Malang|matos
Mall Olympic Garden|b|-7.9770,112.6239|Malang|mog malang
Stasiun Malang|t|-7.9781,112.6373|Malang|stasiun malang kota baru
Terminal Arjosari|t|-7.9346,112.6585|Malang|arjosari
Simpang Karanglo|m|-7.9157,112.6552|Malang|karanglo,exit tol singosari
Pasar Lawang|mb|-7.8344,112.6970|Malang|lawang
Tunjungan Plaza|b|-7.2622,112.7387|Surabaya|jalan tunjungan
Pakuwon Mall Surabaya|b|-7.2891,112.6756|Surabaya|
Galaxy Mall|b|-7.2764,112.7805|Surabaya|
Pasar Turi|b|-7.2453,112.7345|Surabaya|
Bundaran Waru|m|-7.3466,112.7286|Surabaya|waru
Jembatan Suramadu|mw|-7.1970,112.7800@13|Surabaya|suramadu
Alun-alun Gresik|a|-7.1571,112.6560|Gresik|
Tugu Pahlawan|w|-7.2458,112.7378|Surabaya|
Taman Bungkul|w|-7.2913,112.7398|Surabaya|
Stasiun Surabaya Gubeng|t|-7.2654,112.7523|Surabaya|gubeng
Terminal Purabaya|t|-7.3508,112.7248|Sidoarjo|bungurasih
Alun-alun Sidoarjo|a|-7.4463,112.7179|Sidoarjo|
Simpang Lima Gumul|wm|-7.8159,112.0622@14|Kediri|slg kediri
Alun-alun Jember|a|-8.1689,113.7022|Jember|
Gunung Bromo|w|-7.9425,112.9530@12.5|Probolinggo|bromo
Kawah Ijen|w|-8.0580,114.2420@13|Banyuwangi|ijen
Pelabuhan Ketapang|tm|-8.1428,114.4003@14|Banyuwangi|ketapang banyuwangi
Pelabuhan Gilimanuk|tm|-8.1620,114.4370@14|Jembrana, Bali|gilimanuk
Pantai Kuta|w|-8.7180,115.1690|Badung, Bali|kuta,kuta bali
Beachwalk Kuta|bw|-8.7168,115.1695|Badung, Bali|
Simpang Dewa Ruci|m|-8.7217,115.1832|Badung, Bali|simpang siur kuta
Mal Bali Galeria|b|-8.7235,115.1844|Badung, Bali|
Seminyak|wm|-8.6899,115.1640@14|Badung, Bali|
Canggu|wm|-8.6500,115.1330@13.5|Badung, Bali|
Pantai Sanur|w|-8.6860,115.2640@14|Denpasar, Bali|sanur
Lapangan Puputan Badung|a|-8.6569,115.2175|Denpasar, Bali|puputan,alun alun denpasar
Ubud|wm|-8.5068,115.2626@14|Gianyar, Bali|monkey forest,puri ubud
Tanah Lot|w|-8.6212,115.0868|Tabanan, Bali|
Pura Uluwatu|w|-8.8291,115.0849@14|Badung, Bali|uluwatu
Garuda Wisnu Kencana|w|-8.8130,115.1670|Badung, Bali|gwk
Pantai Melasti|w|-8.8483,115.1599|Badung, Bali|
Pantai Pandawa|w|-8.8458,115.1851|Badung, Bali|
Nusa Dua|w|-8.8010,115.2300@13.5|Badung, Bali|
Bandara Ngurah Rai|t|-8.7467,115.1668@14|Badung, Bali|bandara bali,denpasar airport
Bedugul|w|-8.2752,115.1668@14|Tabanan, Bali|ulun danu beratan,danau beratan
Kintamani|w|-8.2720,115.3560@13|Bangli, Bali|penelokan,gunung batur
Pantai Senggigi|w|-8.4982,116.0454@14|Lombok|senggigi
Gili Trawangan|w|-8.3510,116.0390@13.5|Lombok|
Mandalika|w|-8.8960,116.3000@13|Lombok|sirkuit mandalika,kuta lombok
Sembalun|w|-8.3635,116.5339@12.5|Lombok Timur|gunung rinjani,rinjani
Labuan Bajo|w|-8.4960,119.8870@13.5|Manggarai Barat|komodo
Jam Gadang|wa|-0.3052,100.3694|Bukittinggi|
Pantai Padang|w|-0.9500,100.3510|Padang|taplau
Sitinjau Lauik|m|-0.9498,100.5160@13|Padang|sitinjau lauik
Lapangan Merdeka Medan|a|3.5908,98.6782|Medan|
Istana Maimun|w|3.5752,98.6839|Medan|
Sun Plaza|b|3.5824,98.6717|Medan|
Berastagi|wm|3.1890,98.5080@13.5|Karo|brastagi
Danau Toba|w|2.6618,98.9392@11|Parapat, Simalungun|parapat
Jembatan Ampera|wm|-2.9917,104.7635|Palembang|ampera,benteng kuto besak
Palembang Icon|b|-2.9786,104.7458|Palembang|
Mal SKA|b|0.4996,101.4181|Pekanbaru|ska pekanbaru
Pelabuhan Bakauheni|tm|-5.8710,105.7560@14|Lampung Selatan|bakauheni
Bundaran Gajah Lampung|m|-5.4290,105.2620|Bandar Lampung|tugu adipura
Jembatan Barelang|w|0.9840,104.0400@14|Batam|barelang
Masjid Raya Baiturrahman|w|5.5536,95.3172|Banda Aceh|
Pantai Panjang|w|-3.8045,102.2575@14|Bengkulu|
Pantai Tanjung Tinggi|w|-2.5513,107.7130@13|Belitung|
Pantai Tanjung Kelayang|w|-2.5583,107.6715@13|Belitung|
Tugu Khatulistiwa|w|0.0009,109.3222|Pontianak|
Bundaran Digulis|m|-0.0553,109.3495|Pontianak|digulis
Jembatan Mahakam|m|-0.5070,117.1190|Samarinda|mahakam
Duta Mall|b|-3.3224,114.6034|Banjarmasin|
Ibu Kota Nusantara|w|-0.9700,116.7000@12|Penajam Paser Utara|ikn
Bundaran Besar|m|-2.2075,113.9163|Palangka Raya|
Pulau Derawan|w|2.2833,118.2470@13.5|Berau|derawan
Pantai Losari|w|-5.1437,119.4069|Makassar|losari
Fort Rotterdam|w|-5.1340,119.4055|Makassar|
Mall Panakkukang|b|-5.1570,119.4465|Makassar|panakkukang
Rantepao|w|-2.9700,119.8990@13.5|Toraja Utara|toraja
Bunaken|w|1.6200,124.7600@13|Manado|
Raja Ampat|w|-0.4300,130.8200@11|Papua Barat Daya|waisai
`;

/** Sejauh mana kamera masih termasuk titik itu, dalam kilometer. Titik yang dilihat dari jauh (jalur Puncak, Danau Toba) memang luas. */
export const radiusTitik = (zoom: number) => 1.5 * Math.min(8, 2 ** Math.max(0, 15 - zoom));

let siap: Titik[] | null = null;
export const daftarTitik = (): Titik[] => (siap ??= DAFTAR.trim().split('\n').map(baris => {
  const [nama, jenis, letak, kota, lain] = baris.split('|'), [lat, lng, zoom] = letak.split(/[,@]/).map(Number);
  return { nama, kat: [...jenis].map(j => KODE[j]), lat, lng, zoom: zoom || 15, kota, lain: lain ? lain.split(',') : [] };
}));

/** Kamera yang namanya sendiri menyebut jenis tempatnya ikut masuk ke pilihannya, tanpa perlu didaftar di atas. */
export const POLA: Record<Kategori, RegExp> = {
  macet: /\b(?:simpang|sp ?\d|perempatan|pertigaan|persimpangan|bundaran|bunderan|exit|gerbang tol|gt|simpang susun|flyover|fly over|underpass|u ?turn|ring ?road|jalur puncak|pantura)\b/i,
  alun: /\b(?:alun[- ]?alun|alun2|lapangan|titik nol|nol km|tugu|taman kota|simpang (?:lima|tujuh|5|7))\b/i,
  belanja: /\b(?:mal|mall|plaza|plasa|pasar|town square|citywalk|supermall|hypermart|transmart|ramayana|matahari|pertokoan|malioboro)\b/i,
  wisata: /\b(?:pantai|candi|gunung|gunungapi|merapi|bromo|semeru|wisata|museum|keraton|benteng|waduk|danau|telaga|puncak|bukit|taman(?! makam)|kebun raya|malioboro|jam gadang|panorama|pulau|jembatan ampera)\b/i,
  stasiun: /\b(?:stasiun|terminal|pelabuhan|dermaga|bandara|halte|air putih)\b/i,
};
