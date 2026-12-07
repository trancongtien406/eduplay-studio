import { DEFAULT_GAME_CONFIG, type GameConfig, type PlayMode } from '@eduplay/contracts';
import {
  bossAssets,
  climbAssets,
  escapeAssets,
  fighterAssets,
  kingdomAssets,
  labAssets,
  puzzleAssets,
  raceAssets,
  boatAssets,
  cardAssets,
  courtAssets,
  debateAssets,
  directorAssets,
  investorAssets,
  logisticsAssets,
  relayAssets,
  safeAssets,
  siegeAssets,
  summitAssets,
  territoryAssets,
  treeAssets,
  wisdomAssets,
  egyptAssets,
  hospitalAssets,
  mazeAssets,
  memoryAssets,
  restaurantAssets,
  soccerAssets,
  restScenes,
  assetsFor,
  startupAssets,
  towerAssets,
  type AssetManifestEntry,
} from './assets.js';
import { catalog, type CatalogEntry } from './catalog.js';

export interface TemplateManifest {
  id: string;
  version: string;
  rulesetVersion: string;
  name: string;
  summary: string;
  supportedModes: PlayMode[];
  interactionTypes: CatalogEntry['interactionTypes'];
  ageRange: { min: number; max: number };
  configSchema: GameConfig;
  initialState: { phase: 'CREATED' };
  commandSchema: string[];
  assetManifest: AssetManifestEntry[];
  rendererKey: string;
  accessibilityFallback: 'dom';
  available: boolean;
}

const sharedCommands = [
  'START',
  'PAUSE',
  'RESUME',
  'OPEN_ROUND',
  'SUBMIT_ANSWER',
  'MANUAL_ASSESS',
  'SELECT_ACTION',
  'USE_NITRO',
  'SKIP',
  'LOCK',
  'NEXT',
  'END',
  'CANCEL',
];

export const templates: TemplateManifest[] = [
  {
    id: 'knowledge-fighter',
    version: '1.0.0',
    rulesetVersion: '1.0.0',
    name: 'Đấu võ học đường',
    summary: 'Hai phe. Câu đúng mở quyền chọn đòn hoặc khiên; khiên chịu sát thương trước. Không ai được lợi vì mạng nhanh.',
    supportedModes: ['HOST_ONLY', 'INDIVIDUAL', 'TEAM', 'HYBRID'],
    interactionTypes: ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER', 'ORDERING'],
    ageRange: { min: 6, max: 18 },
    configSchema: DEFAULT_GAME_CONFIG,
    initialState: { phase: 'CREATED' },
    commandSchema: sharedCommands.filter((command) => command !== 'USE_NITRO'),
    assetManifest: fighterAssets,
    rendererKey: 'fighter',
    accessibilityFallback: 'dom',
    available: true,
  },
  {
    id: 'knowledge-race',
    version: '1.0.0',
    rulesetVersion: '1.0.0',
    name: 'Đua xe tri thức',
    summary: 'Vị trí do server tính khi chốt câu. Phaser chỉ nội suy. Nitro là lựa chọn, không phải phần thưởng tự chạy.',
    supportedModes: ['HOST_ONLY', 'INDIVIDUAL', 'TEAM', 'HYBRID'],
    interactionTypes: ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER', 'ORDERING'],
    ageRange: { min: 6, max: 18 },
    configSchema: DEFAULT_GAME_CONFIG,
    initialState: { phase: 'CREATED' },
    commandSchema: sharedCommands.filter((command) => command !== 'SELECT_ACTION'),
    assetManifest: raceAssets,
    rendererKey: 'race',
    accessibilityFallback: 'dom',
    available: true,
  },
  {
    id: 'boss-raid',
    version: '1.0.0',
    rulesetVersion: '1.0.0',
    name: 'Boss Raid',
    summary: 'Cả lớp cùng trừ máu một boss. Đúng gây 120, một phần 50, sửa sai 40. Không loại học sinh.',
    supportedModes: ['HOST_ONLY', 'INDIVIDUAL', 'TEAM', 'HYBRID'],
    interactionTypes: ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER', 'ORDERING'],
    ageRange: { min: 6, max: 18 },
    configSchema: DEFAULT_GAME_CONFIG,
    initialState: { phase: 'CREATED' },
    commandSchema: sharedCommands.filter((command) => command !== 'USE_NITRO' && command !== 'SELECT_ACTION'),
    assetManifest: bossAssets,
    rendererKey: 'boss',
    accessibilityFallback: 'dom',
    available: true,
  },
  sceneTemplate('mountain-climb', 'Leo núi', 'Đúng lên 8, một phần lên 3, sửa sai lên 5. Sai hoặc hết giờ trượt xuống 4, không dưới chân núi.', climbAssets, false),
  sceneTemplate('kingdom-builder', 'Xây dựng vương quốc', 'Câu đúng mở lựa chọn lương, gỗ hoặc đá. Đủ 20 mỗi loại thì xong một phía.', kingdomAssets, true),
  sceneTemplate('tower-defense', 'Tower Defense', 'Câu đúng cộng vàng. Mũi tên tốn 8 vàng gây 10, đại bác tốn 16 gây 24 cho đợt quái chung.', towerAssets, true),
  sceneTemplate('escape-room', 'Escape Room', 'Chỉ câu đúng hoặc sửa sai mở một ổ khóa. Đúng một phần không mở cửa.', escapeAssets, false),
  sceneTemplate('startup', 'Startup Simulator', 'Đúng cộng quỹ, sai trừ quỹ. Quỹ không âm và không vượt mục tiêu.', startupAssets, false),
  sceneTemplate('knowledge-puzzle', 'Ghép hình kiến thức', 'Câu đúng hoặc sửa sai lắp một mảnh. Đúng một phần chưa lắp mảnh.', puzzleAssets, false),
  sceneTemplate('virtual-lab', 'Phòng thí nghiệm bí ẩn', 'Chỉ câu khó (độ khó từ 2) và đúng hoặc sửa sai mới đẩy thí nghiệm.', labAssets, false),
  sceneTemplate('card-arena', 'Đấu trường thẻ bài', 'Câu đúng rút thẻ đánh, một phần rút khiên, sửa sai rút hồi máu. Phải đánh thẻ mới trừ máu đối thủ.', cardAssets, true),
  sceneTemplate('knowledge-soccer', 'Bóng đá tri thức', 'Câu đúng có bóng. Sút ghi 1, hoặc chuyền để cú sút sau ghi 2. Sai thì mất bóng.', soccerAssets, true),
  sceneTemplate('boat-race', 'Đua thuyền', 'Chèo rồi lái thì tăng tốc. Lặp một nhịp thì chậm lại.', boatAssets, true),
  sceneTemplate('maze', 'Mê cung', 'Đúng đi tới một ô. Hai lần sai liên tiếp thì lùi một ô, không về trước lối vào.', mazeAssets, false),
  sceneTemplate('egypt', 'Thám hiểm Ai Cập', 'Câu sắp xếp mở hai phòng, câu đúng khác mở một phòng, sai thì đóng phòng vừa mở.', egyptAssets, false),
  sceneTemplate('restaurant', 'Quản lý nhà hàng', 'Đúng tiêu một nguyên liệu và ra một suất. Sai chỉ hao nguyên liệu. Hết kho thì không phục vụ được.', restaurantAssets, false),
  sceneTemplate('hospital', 'Bệnh viện ảo', 'Chỉ ca khó mới tính. Đúng thì xử lý ca và xóa cờ chờ. Sai hoặc một phần thì đánh dấu giáo viên cần xem.', hospitalAssets, false),
  sceneTemplate('courtroom', 'Phiên tòa giả lập', 'Câu đúng để làm chứng. Đủ ba chứng cứ mới được kết luận.', courtAssets, true),
  sceneTemplate('memory-battle', 'Memory Battle', 'Hai câu đúng liên tiếp mới ghép một cặp. Sai hoặc một phần thì đứt chuỗi, cặp đã ghép giữ nguyên.', memoryAssets, false),
  sceneTemplate('debate', 'Đấu trường tranh biện', 'Chỉ câu đúng mới chọn luận điểm, dẫn chứng hoặc phản biện. Đủ cả ba thì khép luận.', debateAssets, true),
  sceneTemplate('siege', 'Công thành chiến', 'Câu đúng lắp trục phá. Phá cần hai nấc và trừ tường. Gia cố thì tường tăng, không quá 100.', siegeAssets, true),
  sceneTemplate('territory', 'Chiếm lãnh thổ', 'Câu đúng được một lượt tiếp tế. Dùng tiếp tế để giữ một ô. Sai thì mất một ô.', territoryAssets, true),
  sceneTemplate('tree-of-life', 'Cây sự sống', 'Câu đúng cộng một nguồn. Cây chỉ lớn khi nước, nắng và đất không lệch quá 5.', treeAssets, true),
  sceneTemplate('investor', 'Nhà đầu tư giả lập', 'Câu đúng cộng tiền. Đầu tư đổi 10 tiền lấy 15 danh mục. Sai thì danh mục giảm, không âm.', investorAssets, true),
  sceneTemplate('logistics', 'Logistics Simulator', 'Xếp hàng lên xe tối đa 4, rồi điều xe để giao. Sai làm rơi một kiện trên xe.', logisticsAssets, true),
  sceneTemplate('safe-crack', 'Giải mã két sắt', 'Chỉ câu đúng từ độ khó 2 mới đóng một chốt. Sai thì két về không.', safeAssets, false),
  sceneTemplate('wisdom-tower', 'Tòa tháp trí tuệ', 'Lên tầng chỉ khi độ khó của câu ít nhất bằng tầng kế. Sai thì tụt một tầng.', wisdomAssets, false),
  sceneTemplate('summit', 'Hội nghị quốc tế', 'Câu đúng để đề nghị, yêu cầu, hoặc nhân nhượng. Đủ đề nghị và yêu cầu, hoặc hai nhân nhượng, thì chốt thỏa thuận.', summitAssets, true),
  sceneTemplate('relay-story', 'Kể chuyện tiếp sức', 'Câu đúng chỉ nối nhịp nếu khác loại câu vừa kể. Sai thì gỡ nhịp cuối.', relayAssets, false),
  sceneTemplate('world-director', 'Đạo diễn thế giới', 'Câu đúng chọn nhánh A hoặc B và thêm một cảnh. Kết cần đủ cảnh và cả hai nhánh.', directorAssets, true),
  ...restScenes.map((scene) => sceneTemplate(scene.id, scene.title, scene.summary, assetsFor(scene.id), scene.withAction)),
];

function sceneTemplate(id: string, name: string, summary: string, assetManifest: AssetManifestEntry[], withAction: boolean): TemplateManifest {
  return {
    id,
    version: '1.0.0',
    rulesetVersion: '1.0.0',
    name,
    summary,
    supportedModes: ['HOST_ONLY', 'INDIVIDUAL', 'TEAM', 'HYBRID'],
    ageRange: { min: 6, max: 18 },
    configSchema: DEFAULT_GAME_CONFIG,
    initialState: { phase: 'CREATED' },
    interactionTypes: ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER', 'ORDERING', 'MATCHING', 'HOTSPOT', 'ESSAY', 'VARIABLE'],
    commandSchema: sharedCommands.filter((command) => command !== 'USE_NITRO' && (withAction || command !== 'SELECT_ACTION')),
    assetManifest,
    rendererKey: 'board',
    accessibilityFallback: 'dom',
    available: true,
  };
}

export function listTemplates(filter?: { available?: boolean; mode?: PlayMode; q?: string }): Array<TemplateManifest | CatalogEntry> {
  const q = filter?.q?.trim().toLowerCase();
  const playable = templates.filter((template) => {
    if (filter?.available === true && !template.available) return false;
    if (filter?.mode && !template.supportedModes.includes(filter.mode)) return false;
    if (q && !`${template.name} ${template.summary}`.toLowerCase().includes(q)) return false;
    return true;
  });
  if (filter?.available === true) return playable;
  const playableIds = new Set(templates.map((template) => template.id));
  const rest = catalog.filter((entry) => !entry.available && !playableIds.has(entry.id)).filter((entry) => {
    if (filter?.mode && !entry.supportedModes.includes(filter.mode)) return false;
    if (q && !`${entry.name} ${entry.mechanic}`.toLowerCase().includes(q)) return false;
    return true;
  });
  return [...playable, ...rest];
}

export function getPlayableTemplate(id: string): TemplateManifest {
  const template = templates.find((entry) => entry.id === id);
  if (!template || !template.available) throw new Error('Mẫu game chưa chơi được');
  return template;
}

export function defaultConfig(): GameConfig {
  return JSON.parse(JSON.stringify(DEFAULT_GAME_CONFIG)) as GameConfig;
}
