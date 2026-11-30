import type {
  CreatorDailyRevenue,
  CreatorProfile,
  CreatorTopProduct,
  CreatorTopVideo,
  DailyTrendPoint,
  ProductCreatorRef,
  ProductItem,
  ProductWinningVideo,
} from "@/types";

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function formatPastDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const PRODUCT_TEMPLATES: {
  name: string;
  subCategory: string;
  shop: string;
  price: number;
  comm: number;
  aiBias: number;
  hook: string;
}[] = [
  { name: "Gamis Crinkle Airflow Busui Friendly Premium", subCategory: "Gamis & Dress", shop: "Nayla Modest Official", price: 119000, comm: 16, aiBias: 0.78, hook: "Jujur nyesel baru tahu gamis seratus ribuan tapi jatuhnya semewah ini!" },
  { name: "Joly Bolero Sweater Rajut Wanita Jumbo LD 130 cm", subCategory: "Outerwear", shop: "KnitHaus Bandung", price: 95000, comm: 18, aiBias: 0.84, hook: "Jangan beli bolero rajut sebelum lihat bahan tebal LD 130 cm yang satu ini!" },
  { name: "Blouse Korean Style Ribbon Puff Sleeve Linen", subCategory: "Atasan Wanita", shop: "Seoulita Wear ID", price: 89000, comm: 18, aiBias: 0.82, hook: "Baju kantor anti lecek yang bikin pinggang auto kelihatan ramping!" },
  { name: "Celana Kulot Highwaist Scuba Anti Kusut", subCategory: "Bawahan", shop: "Mila Daily Pants", price: 79000, comm: 15, aiBias: 0.64, hook: "Tinggi 155cm pakai kulot ini langsung kelihatan jenjang kayak 168cm!" },
  { name: "Setelan One Set Rayon Twill Polos Adem", subCategory: "One Set", shop: "Aira Homewear Studio", price: 129000, comm: 15, aiBias: 0.42, hook: "Satu setelan bisa buat ngemal, arisan, sampai jemput anak tanpa ribet!" },
  { name: "Dress Kondangan Satin Silk Drapery Elegant", subCategory: "Gamis & Dress", shop: "Velvetia Boutique", price: 165000, comm: 20, aiBias: 0.85, hook: "Dress kondangan harga pelajar tapi dikira beli di butik 600 ribuan!" },
  { name: "Pashmina Silk Shimmer Premium Anti Licin", subCategory: "Hijab", shop: "Luma Hijab Official", price: 39000, comm: 22, aiBias: 0.71, hook: "Pashmina shimmer yang nggak bikin budeg dan langsung tegak di dahi!" },
  { name: "Rok Plisket Mayung Lidah Premium Hyget", subCategory: "Bawahan", shop: "Plisket Cantik ID", price: 54000, comm: 15, aiBias: 0.35, hook: "Rok 50 ribuan tapi lipatannya rapi banget meski dicuci mesin!" },
  { name: "Vest Rompi Tweed Korean Office Look", subCategory: "Outerwear", shop: "ChicOffice Jakarta", price: 109000, comm: 18, aiBias: 0.81, hook: "Cuma tambahin vest ini, kemeja polos lama kamu langsung naik kelas!" },
  { name: "Kemeja Linen Oversize Pocket Resort Style", subCategory: "Atasan Wanita", shop: "Linenia Collective", price: 98000, comm: 16, aiBias: 0.69, hook: "Kemeja linen yang makin sering dicuci malah makin adem dipakai!" },
  { name: "Tunik Brokat Tile Mutiara Modern Wisuda", subCategory: "Gamis & Dress", shop: "Rara Kebaya Modis", price: 149000, comm: 19, aiBias: 0.76, hook: "Tunik kondangan yang nutupin perut buncit tanpa kelihatan kedodoran!" },
  { name: "Jeans Cutbray Highwaist Stretch Snow Blue", subCategory: "Bawahan", shop: "Denimora Studio", price: 135000, comm: 14, aiBias: 0.48, hook: "Akhirnya nemu cutbray yang paha aman tapi pinggang nggak kegedean!" },
  { name: "Blazer Cropped Semi-Wool Kantor Kekinian", subCategory: "Outerwear", shop: "Verve Woman ID", price: 159000, comm: 17, aiBias: 0.84, hook: "Blazer kerja berfuring penuh yang bahunya kokoh tapi nggak gerah!" },
  { name: "Midi Dress Floral Chiffon Lining Full", subCategory: "Gamis & Dress", shop: "Fleurie Lookbook", price: 139000, comm: 18, aiBias: 0.79, hook: "Dress piknik viral yang angin bertiup langsung kelihatan estetik!" },
  { name: "Bergo Maryam Jersey Super Instan Harian", subCategory: "Hijab", shop: "HijabKu Daily", price: 29000, comm: 20, aiBias: 0.31, hook: "Hijab 3 detik langsung rapi, anti tembem buat muka bulat!" },
  { name: "Atasan Knit Rib V-Neck Slimfit Elegan", subCategory: "Atasan Wanita", shop: "Sora Knitwear", price: 69000, comm: 18, aiBias: 0.77, hook: "Atasan rajut 60 ribuan yang bikin leher kelihatan jenjang!" },
  { name: "Rok Cargo Maxi Twill Combed Stretch", subCategory: "Bawahan", shop: "UrbanModest ID", price: 99000, comm: 16, aiBias: 0.68, hook: "Rok cargo anti sempit buat naik motor, kantongnya dalam banget!" },
  { name: "Abaya Turki Jetblack List Payet Mewah", subCategory: "Gamis & Dress", shop: "Al-Zahra Modest", price: 189000, comm: 18, aiBias: 0.83, hook: "Abaya hitam pekat yang nggak nerawang dan jatuhnya super elegan!" },
  { name: "Jaket Crop Denim Washed Korean Street", subCategory: "Outerwear", shop: "Denimora Studio", price: 145000, comm: 15, aiBias: 0.52, hook: "Jaket denim crop yang langsung bikin outfit kasual kelihatan mahal!" },
  { name: "Baju Tidur Piyama Satin Silk Lengan Panjang", subCategory: "One Set", shop: "Lullaby Silk ID", price: 85000, comm: 20, aiBias: 0.73, hook: "Piyama satin dingin yang bikin bangun tidur tetap kelihatan rapi!" },
  { name: "Kemeja Stripe Salur Katun Poplin Kancing", subCategory: "Atasan Wanita", shop: "Seoulita Wear ID", price: 84000, comm: 16, aiBias: 0.66, hook: "Motif salur vertikal ini beneran bikin badan kelihatan lebih slim!" },
  { name: "Celana Cargo Loose Jeans Highwaist", subCategory: "Bawahan", shop: "Mila Daily Pants", price: 129000, comm: 14, aiBias: 0.44, hook: "Celana cargo jeans yang nggak kaku sama sekali pas dipakai duduk!" },
  { name: "Outer Brukat Organza Kondangan Transparan", subCategory: "Outerwear", shop: "Velvetia Boutique", price: 75000, comm: 21, aiBias: 0.86, hook: "Punya manset polos? Tambah outer 70 ribuan ini langsung jadi baju kondangan!" },
  { name: "Gamis Ceruty Babydoll Full Furing Rempel", subCategory: "Gamis & Dress", shop: "Nayla Modest Official", price: 155000, comm: 17, aiBias: 0.75, hook: "Gamis ceruty full furing yang nggak nyeplak dan super flowy!" },
  { name: "Rok Satin Bias Cut Glossy Old Money", subCategory: "Bawahan", shop: "ChicOffice Jakarta", price: 92000, comm: 19, aiBias: 0.88, hook: "Rok satin old money look yang nggak nyeplak di pinggul!" },
];

const VARIANT_SUFFIXES = ["Edisi Terbaru", "Best Seller 2026"];

const AI_CREATOR_SEEDS: {
  handle: string;
  name: string;
  niche: string;
  styleTag: string;
  gmvBase: number;
  commRate: number;
  followers: number;
}[] = [
  { handle: "@nadira.aistyle", name: "Nadira AI Lookbook", niche: "Gamis & Modest AI", styleTag: "AI Try-On Model", gmvBase: 685_000_000, commRate: 18.5, followers: 184000 },
  { handle: "@kirei.virtualfit", name: "Kirei Virtual Outfit", niche: "Korean Style AI", styleTag: "AI Lookbook Avatar", gmvBase: 610_000_000, commRate: 19.2, followers: 142000 },
  { handle: "@salsa.modestai", name: "Salsa Modest Studio", niche: "Dress & Kondangan", styleTag: "AI Try-On Model", gmvBase: 540_000_000, commRate: 19.8, followers: 126000 },
  { handle: "@velyn.ootdai", name: "Velyn OOTD AI", niche: "Office & Old Money", styleTag: "AI Pegang Baju + Try-On", gmvBase: 515_000_000, commRate: 17.6, followers: 118000 },
  { handle: "@aurel.aifashion", name: "Aurel AI Fashion", niche: "Atasan & Outer", styleTag: "AI Avatar Presenter", gmvBase: 472_000_000, commRate: 18.0, followers: 97000 },
  { handle: "@hana.hijabai", name: "Hana Hijab AI", niche: "Hijab & Gamis", styleTag: "AI Try-On Hijab", gmvBase: 430_000_000, commRate: 19.4, followers: 112000 },
  { handle: "@clara.lookai", name: "Clara Lookbook AI", niche: "Dress & Knitwear", styleTag: "AI Cinematic Runway", gmvBase: 398_000_000, commRate: 18.8, followers: 89000 },
  { handle: "@meisya.stylebot", name: "Meisya Style AI", niche: "Kulot & Casual", styleTag: "AI Try-On Model", gmvBase: 375_000_000, commRate: 16.5, followers: 84000 },
  { handle: "@zara.aiboutique", name: "Zara AI Boutique", niche: "Abaya & Satin", styleTag: "AI Lookbook Avatar", gmvBase: 342_000_000, commRate: 19.5, followers: 76000 },
  { handle: "@tania.virtualwear", name: "Tania Virtual Wear", niche: "Blazer & Kantor", styleTag: "AI Avatar Presenter", gmvBase: 325_000_000, commRate: 17.8, followers: 68000 },
  { handle: "@putri.aigamis", name: "Putri AI Gamis", niche: "Gamis Syari", styleTag: "AI Try-On Model", gmvBase: 298_000_000, commRate: 18.2, followers: 71000 },
  { handle: "@chloe.aichic", name: "Chloe AI Chic", niche: "Korean Blouse", styleTag: "AI Pegang Baju", gmvBase: 282_000_000, commRate: 18.6, followers: 64000 },
  { handle: "@dinda.ootdlab", name: "Dinda OOTD Lab", niche: "One Set & Rayon", styleTag: "AI Try-On Model", gmvBase: 265_000_000, commRate: 16.9, followers: 59000 },
  { handle: "@farah.silkai", name: "Farah Silk AI", niche: "Pashmina & Satin", styleTag: "AI Detail Showcase", gmvBase: 244_000_000, commRate: 20.5, followers: 53000 },
  { handle: "@nisa.rackai", name: "Nisa Rack AI", niche: "Rok & Bawahan", styleTag: "AI Pegang Baju + Try-On", gmvBase: 238_000_000, commRate: 17.1, followers: 49000 },
  { handle: "@bellina.aistudio", name: "Bellina AI Studio", niche: "Dress Kondangan", styleTag: "AI Cinematic Runway", gmvBase: 215_000_000, commRate: 19.6, followers: 46000 },
  { handle: "@rania.knitai", name: "Rania Knit AI", niche: "Cardigan & Rajut", styleTag: "AI Try-On Model", gmvBase: 204_000_000, commRate: 17.9, followers: 42000 },
  { handle: "@shafa.modestlab", name: "Shafa Modest Lab", niche: "Tunik & Brokat", styleTag: "AI Lookbook Avatar", gmvBase: 192_000_000, commRate: 18.4, followers: 39000 },
  { handle: "@yuna.aifit", name: "Yuna AI Fit", niche: "Denim & Street", styleTag: "AI Avatar Presenter", gmvBase: 178_000_000, commRate: 15.8, followers: 36000 },
  { handle: "@amelia.flowai", name: "Amelia Flow AI", niche: "Outer & Resort", styleTag: "AI Try-On Model", gmvBase: 165_000_000, commRate: 18.9, followers: 33000 },
];

const NON_AI_CREATORS = [
  { handle: "@rachel.reviewbaju", name: "Rachel Review Baju" },
  { handle: "@mami.lalaootd", name: "Mami Lala OOTD" },
  { handle: "@dewi.racunshopee", name: "Dewi Racun Fashion" },
  { handle: "@intan.haulbdg", name: "Intan Haul Bandung" },
  { handle: "@vivi.tryonreal", name: "Vivi TryOn Real" },
  { handle: "@tiara.dailywear", name: "Tiara Daily Wear" },
];

let cachedProducts: ProductItem[] | null = null;
let cachedCreators: CreatorProfile[] | null = null;

function buildTrend30d(
  baseDailySold: number,
  aiRatio: number,
  baseAffiliators: number,
  rand: () => number
): DailyTrendPoint[] {
  const points: DailyTrendPoint[] = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const label = `${d.getDate()}/${d.getMonth() + 1}`;
    const growthFactor = 0.55 + ((30 - i) / 30) * 0.55;
    const noise = 0.84 + rand() * 0.34;
    const totalSales = Math.max(12, Math.round(baseDailySold * growthFactor * noise));
    const dayAiRatio = Math.min(0.95, Math.max(0.15, aiRatio + (rand() - 0.5) * 0.08));
    const aiSales = Math.round(totalSales * dayAiRatio);
    const nonAiSales = Math.max(0, totalSales - aiSales);
    const affiliators = Math.max(
      4,
      Math.round(baseAffiliators * (0.48 + ((30 - i) / 30) * 0.55) * (0.94 + rand() * 0.12))
    );
    points.push({ day: label, totalSales, aiSales, nonAiSales, affiliators });
  }
  return points;
}

export function getMockTop50Products(): ProductItem[] {
  if (cachedProducts) return cachedProducts;

  const rand = seededRandom(20261128);
  const items: ProductItem[] = [];

  for (let idx = 0; idx < 50; idx++) {
    const tpl = PRODUCT_TEMPLATES[idx % PRODUCT_TEMPLATES.length];
    const variant = idx < 25 ? "" : ` — ${VARIANT_SUFFIXES[idx % 2]}`;
    const productId = `173274729332228${String(1001 + idx)}`;
    const tiktokProductUrl = `https://www.tiktok.com/shop/pdp/${productId}`;

    const rankDecay = Math.pow(0.955, idx);
    const sold1d = Math.max(45, Math.round(1380 * rankDecay * (0.88 + rand() * 0.24)));
    const price = tpl.price + (idx >= 25 ? Math.round((rand() - 0.4) * 15) * 1000 : 0);
    const commRate = Math.min(
      25,
      Math.max(10, tpl.comm + (idx >= 25 ? Math.round((rand() - 0.5) * 4) : 0))
    );
    const commissionRp = Math.round((price * commRate) / 100);
    const gmv1d = sold1d * price;

    const aiRatio = Math.min(0.94, Math.max(0.18, tpl.aiBias + (rand() - 0.5) * 0.14));
    const aiSalesShare = Math.round(aiRatio * 100);
    const aiSold1d = Math.round(sold1d * aiRatio);
    const nonAiSold1d = Math.max(0, sold1d - aiSold1d);

    const totalAff = Math.max(14, Math.round((28 + rand() * 95) * (0.65 + rankDecay * 0.5)));
    const aiAffiliatorCount = Math.max(2, Math.round(totalAff * aiRatio));
    const nonAiAffiliatorCount = Math.max(2, totalAff - aiAffiliatorCount);

    const aiClassifierLabel: ProductItem["aiClassifierLabel"] =
      aiSalesShare >= 65
        ? "Dominan AI"
        : aiSalesShare >= 40
          ? "Campuran AI"
          : "Dominan Non-AI";

    const commScore = Math.min(30, commRate * 1.45);
    const aiFitScore = Math.min(30, aiSalesShare * 0.34);
    const demandScore = Math.min(25, (sold1d / 900) * 25);
    const compScore = Math.max(5, 15 - totalAff * 0.08);
    const aiScore = Math.min(
      98,
      Math.max(54, Math.round(commScore + aiFitScore + demandScore + compScore))
    );

    const aiScoreReason =
      aiScore >= 85
        ? `Sangat layak: komisi ${commRate}%, konversi konten AI kuat (${aiSalesShare}%), dan permintaan video keranjang kuning terus naik.`
        : aiScore >= 72
          ? `Layak dipromosikan: margin komisi ${commRate}% sehat dengan ${aiAffiliatorCount} affiliator AI aktif, cocok pakai hook pembeda.`
          : `Kompetisi cukup padat (${totalAff} affiliator); prioritaskan angle Try-On atau perbandingan bahan agar menonjol.`;

    const topCreators: ProductCreatorRef[] = [];
    for (let c = 0; c < 3; c++) {
      const seedCreator = AI_CREATOR_SEEDS[(idx + c * 3) % AI_CREATOR_SEEDS.length];
      const share = c === 0 ? 0.28 : c === 1 ? 0.19 : 0.12;
      const cSold = Math.max(5, Math.round(aiSold1d * share));
      topCreators.push({
        id: `ai-${idx}-${c}`,
        handle: seedCreator.handle,
        displayName: seedCreator.name,
        isAi: true,
        aiConfidence: Math.round(86 + rand() * 13),
        sold1d: cSold,
        gmv1d: cSold * price,
        hookSample: tpl.hook,
      });
    }
    for (let c = 0; c < 2; c++) {
      const nonAi = NON_AI_CREATORS[(idx + c * 2) % NON_AI_CREATORS.length];
      const share = c === 0 ? 0.32 : 0.2;
      const cSold = Math.max(3, Math.round(nonAiSold1d * share));
      topCreators.push({
        id: `nonai-${idx}-${c}`,
        handle: nonAi.handle,
        displayName: nonAi.name,
        isAi: false,
        aiConfidence: Math.round(12 + rand() * 18),
        sold1d: cSold,
        gmv1d: cSold * price,
        hookSample: tpl.hook,
      });
    }

    const sortedCreators = topCreators.sort((a, b) => b.gmv1d - a.gmv1d);

    // a. Video Winning Penjualan Tertinggi (30 hari / all-time)
    const winningVideosAllTime: ProductWinningVideo[] = sortedCreators
      .slice(0, 3)
      .map((cr, vIdx) => {
        const sold30d = Math.max(180, Math.round(cr.sold1d * (14 - vIdx * 3)));
        const videoId = `744${String(1000000000000000 + idx * 100 + vIdx)}`;
        return {
          id: `win-all-${idx}-${vIdx}`,
          creatorHandle: cr.handle,
          creatorName: cr.displayName,
          isAi: cr.isAi,
          soldCount: sold30d,
          gmvRp: sold30d * price,
          hookSummary:
            vIdx === 0
              ? tpl.hook
              : vIdx === 1
                ? `Cek detail bahan ${tpl.name.split(" ").slice(0, 3).join(" ")} ini sebelum stok warna favorit habis!`
                : `Real try-on! Nggak nyangka harga ${Math.round(price / 1000)}rb jatuhnya serapi ini di badan.`,
          postedDate: formatPastDate(11 + vIdx * 6),
          tiktokVideoUrl: `https://www.tiktok.com/${cr.handle}/video/${videoId}`,
        };
      });

    // b. Video Terlaris 7 Hari Terakhir
    const winningVideos7d: ProductWinningVideo[] = sortedCreators
      .slice(0, 3)
      .map((cr, vIdx) => {
        const sold7d = Math.max(55, Math.round(cr.sold1d * (4.6 - vIdx * 1.1)));
        const videoId = `745${String(2000000000000000 + idx * 100 + vIdx)}`;
        return {
          id: `win-7d-${idx}-${vIdx}`,
          creatorHandle: cr.handle,
          creatorName: cr.displayName,
          isAi: cr.isAi,
          soldCount: sold7d,
          gmvRp: sold7d * price,
          hookSummary:
            vIdx === 0
              ? `Minggu ini viral banget! ${tpl.hook}`
              : vIdx === 1
                ? `Pegang langsung kainnya biar kamu lihat sendiri sejatuh apa bahannya!`
                : `OOTD anti gagal buat harian & kondangan — warna paling cepat ludes di keranjang kuning!`,
          postedDate: formatPastDate(1 + vIdx * 2),
          tiktokVideoUrl: `https://www.tiktok.com/${cr.handle}/video/${videoId}`,
        };
      });

    items.push({
      id: productId,
      rank: idx + 1,
      name: `${tpl.name}${variant}`,
      subCategory: tpl.subCategory,
      shopName: tpl.shop,
      tiktokProductUrl,
      price,
      commissionRate: commRate,
      commissionRp,
      sold1d,
      gmv1d,
      isPreOrder: false,
      isNonLiveOnly: true,
      aiSalesShare,
      aiSold1d,
      nonAiSold1d,
      aiAffiliatorCount,
      nonAiAffiliatorCount,
      aiScore,
      aiScoreReason,
      aiClassifierLabel,
      trend30d: buildTrend30d(sold1d, aiRatio, totalAff, rand),
      topCreators: sortedCreators,
      winningVideosAllTime,
      winningVideos7d,
    });
  }

  cachedProducts = items;
  return items;
}

export function getMockTop20Creators(): CreatorProfile[] {
  if (cachedCreators) return cachedCreators;

  const products = getMockTop50Products();
  const rand = seededRandom(20261201);
  const now = new Date();

  const creators: CreatorProfile[] = AI_CREATOR_SEEDS.map((seed, idx) => {
    const gmv30d = seed.gmvBase;
    const estimatedCommission30d = Math.round((gmv30d * seed.commRate) / 100);
    const checkout30d = Math.round(gmv30d / 112000);

    const revenue30d: CreatorDailyRevenue[] = [];
    const avgDailyComm = estimatedCommission30d / 30;
    const avgDailyGmv = gmv30d / 30;
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const label = `${d.getDate()}/${d.getMonth() + 1}`;
      const wave = 0.72 + ((30 - i) / 30) * 0.42 + (rand() - 0.5) * 0.25;
      revenue30d.push({
        day: label,
        commissionRp: Math.max(450_000, Math.round(avgDailyComm * wave)),
        gmvRp: Math.max(2_500_000, Math.round(avgDailyGmv * wave)),
      });
    }

    const topProducts: CreatorTopProduct[] = [0, 1, 2, 3, 4].map((offset) => {
      const p = products[(idx * 2 + offset * 5) % products.length];
      const sold30d = Math.max(120, Math.round(checkout30d * (0.32 - offset * 0.05)));
      const estComm = Math.round(sold30d * p.price * (p.commissionRate / 100));
      return {
        productId: p.id,
        name: p.name,
        price: p.price,
        commissionRate: p.commissionRate,
        sold30d,
        estimatedCommissionRp: estComm,
        tiktokProductUrl: p.tiktokProductUrl,
      };
    });

    // Video Produk Paling Laris (30d top converting videos)
    const topVideos: CreatorTopVideo[] = topProducts.slice(0, 3).map((tp, vIdx) => {
      const p = products.find((item) => item.id === tp.productId) ?? products[0];
      const views = Math.round((420_000 - vIdx * 105_000) * (0.75 + rand() * 0.5));
      const sold = Math.round(tp.sold30d * 0.62);
      const vidNum = `744${String(5000000000000000 + idx * 100 + vIdx)}`;
      return {
        id: `vid-top-${idx}-${vIdx}`,
        title: `Review ${tp.name.slice(0, 42)}`,
        linkedProductName: tp.name,
        linkedProductId: tp.productId,
        hookText:
          p.topCreators[0]?.hookSample || "Jujur nyesel baru tahu baju sebagus ini!",
        views,
        likes: Math.round(views * (0.045 + rand() * 0.03)),
        sold,
        estimatedCommissionRp: Math.round(tp.estimatedCommissionRp * 0.62),
        conversionRate: Number((3.8 - vIdx * 0.5 + rand() * 0.8).toFixed(1)),
        durationSec: 18 + vIdx * 6,
        postedDate: formatPastDate(8 + vIdx * 5),
        postedAgo: `${8 + vIdx * 5} hari lalu`,
        tiktokVideoUrl: `https://www.tiktok.com/${seed.handle}/video/${vidNum}`,
      };
    });

    // 5 Konten Terbaru Terlaris (7 Hari Terakhir)
    const recentTop5Videos7d: CreatorTopVideo[] = topProducts.map((tp, vIdx) => {
      const p = products.find((item) => item.id === tp.productId) ?? products[0];
      const daysAgo = Math.min(7, vIdx + 1);
      const views = Math.round((185_000 - vIdx * 28_000) * (0.8 + rand() * 0.4));
      const sold7d = Math.max(35, Math.round(tp.sold30d * (0.28 - vIdx * 0.03)));
      const estComm7d = Math.round(sold7d * tp.price * (tp.commissionRate / 100));
      const vidNum = `745${String(8000000000000000 + idx * 100 + vIdx)}`;
      return {
        id: `vid-7d-${idx}-${vIdx}`,
        title: `Konten 7H #${vIdx + 1}: ${tp.name.slice(0, 36)}`,
        linkedProductName: tp.name,
        linkedProductId: tp.productId,
        hookText:
          p.winningVideos7d[vIdx % p.winningVideos7d.length]?.hookSummary ||
          p.topCreators[0]?.hookSample ||
          "Lihat detail kainnya, pantesan minggu ini langsung ludes!",
        views,
        likes: Math.round(views * (0.05 + rand() * 0.03)),
        sold: sold7d,
        estimatedCommissionRp: estComm7d,
        conversionRate: Number((4.1 - vIdx * 0.35 + rand() * 0.6).toFixed(1)),
        durationSec: 15 + vIdx * 4,
        postedDate: formatPastDate(daysAgo),
        postedAgo: `${daysAgo} hari lalu`,
        tiktokVideoUrl: `https://www.tiktok.com/${seed.handle}/video/${vidNum}`,
      };
    });

    return {
      id: `creator-${idx + 1}`,
      rank: idx + 1,
      handle: seed.handle,
      displayName: seed.name,
      tiktokProfileUrl: `https://www.tiktok.com/${seed.handle}`,
      niche: seed.niche,
      followers: seed.followers,
      isAiCreator: true,
      aiStyleTag: seed.styleTag,
      gmv30d,
      avgCommissionRate: seed.commRate,
      estimatedCommission30d,
      checkout30d,
      revenue30d,
      topProducts,
      topVideos,
      recentTop5Videos7d,
    };
  });

  creators.sort((a, b) => b.estimatedCommission30d - a.estimatedCommission30d);
  creators.forEach((c, i) => {
    c.rank = i + 1;
  });

  cachedCreators = creators;
  return creators;
}
