import { CARTOON_PACK, cartoonAvatarAssets } from './avatars.js';

export const bossAssets: AssetManifestEntry[] = [
  asset('boss.background.lair', 'background', 'Hang động lớp học cách điệu, boss hư cấu ở cuối phòng.', 'Hang boss', 1920, 1080, '16:9', 'webp', 'rect', '#2a1c30', 'BOSS'),
  asset('boss.background.explain', 'background', 'Nền tĩnh sau khi boss bị đánh, để đọc lời giải.', 'Nền giải thích boss', 1920, 1080, '16:9', 'webp', 'rect', '#241826', 'GIẢI'),
  asset('boss.character.boss', 'character', 'Boss hư cấu, không bạo lực đồ họa.', 'Boss', 512, 512, '1:1', 'png', 'circle', '#6b2d5b', 'B'),
  asset('boss.icon.hit', 'icon', 'Biểu tượng đòn đánh vào boss.', 'Đòn', 128, 128, '1:1', 'png', 'circle', '#d84a2f', 'Đ'),
];

export type AssetKind = 'background' | 'character' | 'icon' | 'illustration' | 'ui';
export type AssetFormat = 'png' | 'webp';
export type AssetShape = 'rect' | 'roundRect' | 'circle';

export interface AssetManifestEntry {
  key: string;
  kind: AssetKind;
  /** Artwork to drop in later. Placeholder shapes use color until the file exists. */
  intended: string;
  alt: string;
  width: number;
  height: number;
  aspectRatio: string;
  format: AssetFormat;
  shape: AssetShape;
  color: string;
  label: string;
}

export const platformAssets: AssetManifestEntry[] = [
  asset('platform.brand.mark', 'illustration', 'Dấu vuông bo tròn, chữ EP trên nền son, không chi tiết cảnh.', 'Dấu EduPlay', 256, 256, '1:1', 'png', 'circle', '#d84a2f', 'EP'),
  asset('platform.brand.hero', 'illustration', 'Lớp học nhìn từ cuối phòng: bảng lớn thành màn chơi, học sinh chỉ là bóng người, không chân dung thật.', 'Minh họa lớp học chơi', 1600, 900, '16:9', 'webp', 'rect', '#1c2430', 'LỚP'),
  asset('platform.icon.library', 'icon', 'Biểu tượng chồng thẻ câu hỏi.', 'Thư viện nội dung', 128, 128, '1:1', 'png', 'roundRect', '#0f6e62', 'THƯ'),
  asset('platform.icon.catalog', 'icon', 'Biểu tượng lưới các mẫu game.', 'Danh mục game', 128, 128, '1:1', 'png', 'roundRect', '#1f6f93', 'GAME'),
  asset('platform.icon.host', 'icon', 'Biểu tượng bục giáo viên.', 'Bảng điều khiển', 128, 128, '1:1', 'png', 'roundRect', '#d84a2f', 'HOST'),
  asset('platform.icon.display', 'icon', 'Biểu tượng màn chiếu.', 'Màn chiếu', 128, 128, '1:1', 'png', 'roundRect', '#1c2430', 'CHIẾU'),
  asset('platform.icon.join', 'icon', 'Biểu tượng cửa phòng và mã.', 'Vào phòng', 128, 128, '1:1', 'png', 'roundRect', '#e2a322', 'VÀO'),
  asset('platform.icon.report', 'icon', 'Biểu tượng hai cột: học tập và trò chơi.', 'Báo cáo', 128, 128, '1:1', 'png', 'roundRect', '#0f6e62', 'BÁO'),
  asset('platform.empty.library', 'illustration', 'Bàn giáo viên trống, vài thẻ giấy chưa viết.', 'Chưa có bộ nội dung', 800, 600, '4:3', 'webp', 'rect', '#c4b49a', 'TRỐNG'),
  asset('platform.empty.session', 'illustration', 'Sảnh trống với hai ghế đội.', 'Chưa có phòng', 800, 600, '4:3', 'webp', 'rect', '#d9d0c1', 'PHÒNG'),
];

export const fighterAssets: AssetManifestEntry[] = [
  asset('fighter.background.arena', 'background', 'Sàn võ đường học đường cách điệu, phẳng, không bạo lực đồ họa.', 'Sàn đấu', 1920, 1080, '16:9', 'webp', 'rect', '#1c2430', 'SÀN'),
  asset('fighter.background.explain', 'background', 'Nền tĩnh để đọc lời giải, ít chi tiết.', 'Nền giải thích', 1920, 1080, '16:9', 'webp', 'rect', '#243044', 'GIẢI'),
  asset('fighter.character.red', 'character', 'Linh vật đội đỏ, dáng đứng thân thiện, nhìn ngang, không vũ khí thật.', 'Đội Đỏ', 512, 512, '1:1', 'png', 'circle', '#d84a2f', 'ĐỎ'),
  asset('fighter.character.blue', 'character', 'Linh vật đội lam, cùng ngôn ngữ hình với đội đỏ.', 'Đội Lam', 512, 512, '1:1', 'png', 'circle', '#1f6f93', 'LAM'),
  asset('fighter.icon.attack', 'icon', 'Biểu tượng ra đòn, hình học, không máu.', 'Tấn công', 128, 128, '1:1', 'png', 'circle', '#d84a2f', 'ĐÒN'),
  asset('fighter.icon.shield', 'icon', 'Biểu tượng khiên tròn.', 'Khiên', 128, 128, '1:1', 'png', 'circle', '#1f6f93', 'KHIÊN'),
  asset('fighter.icon.combo', 'icon', 'Ba tia ngắn xếp thành một dấu.', 'Combo', 128, 128, '1:1', 'png', 'circle', '#e2a322', 'COMBO'),
  asset('fighter.icon.support', 'icon', 'Hai vòng lồng nhau, hành động hỗ trợ.', 'Hỗ trợ', 128, 128, '1:1', 'png', 'circle', '#0f6e62', 'HỖ'),
  asset('fighter.icon.heal', 'icon', 'Dấu cộng trong vòng, hồi sau khi sửa sai.', 'Hồi phục', 128, 128, '1:1', 'png', 'circle', '#2f9e8f', 'HỒI'),
  asset('fighter.ui.energy', 'ui', 'Chấm năng lượng nhỏ.', 'Năng lượng', 64, 64, '1:1', 'png', 'circle', '#e2a322', 'NL'),
  asset('fighter.ui.hp', 'ui', 'Chấm sinh lực nhỏ.', 'Sinh lực', 64, 64, '1:1', 'png', 'circle', '#d84a2f', 'HP'),
];

export const raceAssets: AssetManifestEntry[] = [
  asset('race.background.track', 'background', 'Đường đua sân trường nhìn nghiêng, vạch kẻ rõ, không khán đài đông.', 'Đường đua', 1920, 1080, '16:9', 'webp', 'rect', '#16352f', 'ĐUA'),
  asset('race.background.explain', 'background', 'Nền vạch đích đã nguội, dùng khi giải thích.', 'Nền giải thích đua', 1920, 1080, '16:9', 'webp', 'rect', '#1c2430', 'GIẢI'),
  asset('race.character.car-red', 'character', 'Xe nhìn nghiêng màu đỏ, bánh đơn giản, không logo hãng.', 'Xe đỏ', 512, 256, '2:1', 'png', 'roundRect', '#d84a2f', 'XE'),
  asset('race.character.car-blue', 'character', 'Xe nhìn nghiêng màu lam, cùng khung với xe đỏ.', 'Xe lam', 512, 256, '2:1', 'png', 'roundRect', '#1f6f93', 'XE'),
  asset('race.character.car-gold', 'character', 'Xe nhìn nghiêng màu vàng.', 'Xe vàng', 512, 256, '2:1', 'png', 'roundRect', '#e2a322', 'XE'),
  asset('race.character.car-teal', 'character', 'Xe nhìn nghiêng màu teal.', 'Xe teal', 512, 256, '2:1', 'png', 'roundRect', '#0f6e62', 'XE'),
  asset('race.prop.finish', 'illustration', 'Cờ ô vuông đích, đứng dọc.', 'Đích', 256, 512, '1:2', 'png', 'rect', '#f4f0e6', 'ĐÍCH'),
  asset('race.icon.nitro', 'icon', 'Bình nitro cách điệu.', 'Nitro', 128, 128, '1:1', 'png', 'circle', '#e24a2a', 'N2O'),
  asset('race.icon.checkpoint', 'icon', 'Cờ checkpoint nhỏ.', 'Mốc', 128, 128, '1:1', 'png', 'circle', '#e2a322', 'MỐC'),
  asset('race.ui.position', 'ui', 'Mốc vị trí trên đường.', 'Vị trí', 64, 64, '1:1', 'png', 'circle', '#f4f0e6', 'KM'),
];

export const towerAssets = scenePack('tower', 'tháp phòng thủ', '#1f6f93');
export const kingdomAssets = scenePack('kingdom', 'vương quốc', '#e2a322');
export const escapeAssets = scenePack('escape', 'phòng thoát', '#2a1c30');
export const puzzleAssets = scenePack('puzzle', 'ghép hình', '#0f6e62');
export const labAssets = scenePack('lab', 'phòng thí nghiệm', '#1f6f93');
export const climbAssets = scenePack('climb', 'leo núi', '#6b2d5b');
export const startupAssets = scenePack('startup', 'startup', '#d84a2f');
export const cardAssets = scenePack('card', 'đấu trường thẻ', '#6b2d5b');
export const soccerAssets = scenePack('soccer', 'bóng đá', '#0f6e62');
export const boatAssets = scenePack('boat', 'đua thuyền', '#1f6f93');
export const mazeAssets = scenePack('maze', 'mê cung', '#2a1c30');
export const egyptAssets = scenePack('egypt', 'thám hiểm Ai Cập', '#e2a322');
export const restaurantAssets = scenePack('restaurant', 'nhà hàng', '#d84a2f');
export const hospitalAssets = scenePack('hospital', 'bệnh viện', '#1f6f93');
export const courtAssets = scenePack('court', 'phiên tòa', '#243044');
export const memoryAssets = scenePack('memory', 'ghép trí nhớ', '#0f6e62');
export const debateAssets = scenePack('debate', 'tranh biện', '#6b2d5b');
export const summitAssets = scenePack('summit', 'hội nghị', '#1f6f93');
export const relayAssets = scenePack('relay', 'kể chuyện tiếp sức', '#e2a322');
export const directorAssets = scenePack('director', 'đạo diễn thế giới', '#6b2d5b');
export const siegeAssets = scenePack('siege', 'công thành', '#d84a2f');
export const territoryAssets = scenePack('territory', 'lãnh thổ', '#0f6e62');
export const investorAssets = scenePack('investor', 'nhà đầu tư', '#e2a322');
export const logisticsAssets = scenePack('logistics', 'logistics', '#1f6f93');
export const treeAssets = scenePack('tree', 'cây sự sống', '#0f6e62');
export const safeAssets = scenePack('safe', 'két sắt', '#243044');
export const wisdomAssets = scenePack('wisdom', 'tòa tháp trí tuệ', '#6b2d5b');

const byTemplate: Record<string, AssetManifestEntry[]> = {
  platform: platformAssets,
  'knowledge-fighter': fighterAssets,
  'knowledge-race': raceAssets,
  [CARTOON_PACK]: cartoonAvatarAssets,
  'boss-raid': bossAssets,
  'tower-defense': towerAssets,
  'kingdom-builder': kingdomAssets,
  'escape-room': escapeAssets,
  'knowledge-puzzle': puzzleAssets,
  'virtual-lab': labAssets,
  'mountain-climb': climbAssets,
  startup: startupAssets,
  'card-arena': cardAssets,
  'knowledge-soccer': soccerAssets,
  'boat-race': boatAssets,
  maze: mazeAssets,
  egypt: egyptAssets,
  restaurant: restaurantAssets,
  hospital: hospitalAssets,
  courtroom: courtAssets,
  'memory-battle': memoryAssets,
  debate: debateAssets,
  summit: summitAssets,
  'relay-story': relayAssets,
  'world-director': directorAssets,
  siege: siegeAssets,
  territory: territoryAssets,
  investor: investorAssets,
  logistics: logisticsAssets,
  'tree-of-life': treeAssets,
  'safe-crack': safeAssets,
  'wisdom-tower': wisdomAssets,
};

export const restScenes: { id: string; prefix: string; title: string; summary: string; name: string; color: string; withAction: boolean }[] = [
  { id: 'mage-war', prefix: 'mage', title: 'Đại chiến pháp sư', summary: 'Câu đúng cộng mana. Phép tốn 3 mana và đóng một ấn chú.', name: 'pháp sư', color: '#6b2d5b', withAction: true },
  { id: 'robot-battle', prefix: 'robot', title: 'Robot Battle', summary: 'Câu đúng lắp một linh kiện. Đủ 3 thì lắp một robot.', name: 'robot', color: '#1f6f93', withAction: true },
  { id: 'beast-arena', prefix: 'beast', title: 'Đấu trường quái thú', summary: 'Câu đúng tăng kết nối. Triệu thú tốn 2 kết nối.', name: 'quái thú', color: '#d84a2f', withAction: true },
  { id: 'ninja-war', prefix: 'ninja', title: 'Đại chiến ninja', summary: 'Câu đúng tăng ẩn thân. Bẫy tốn 2 ẩn thân. Sai thì mất ẩn thân.', name: 'ninja', color: '#243044', withAction: true },
  { id: 'element-warrior', prefix: 'element', title: 'Chiến binh nguyên tố', summary: 'Mỗi loại câu cộng một nguyên tố. Đủ bốn nguyên tố thì hài hòa và trừ mỗi nguyên tố một.', name: 'nguyên tố', color: '#e2a322', withAction: false },
  { id: 'knowledge-basketball', prefix: 'basket', title: 'Bóng rổ', summary: 'Câu đúng có bóng. Ném ghi 2, kiến tạo rồi ném ghi 3. Sai thì mất bóng.', name: 'bóng rổ', color: '#d84a2f', withAction: true },
  { id: 'marathon', prefix: 'marathon', title: 'Marathon', summary: 'Đúng tiến 3 km, một phần tiến 1, sửa sai tiến 2. Sai lùi 1, không dưới 0. Cột mốc chia hết 5 là trạm nước.', name: 'marathon', color: '#0f6e62', withAction: false },
  { id: 'school-olympics', prefix: 'olympic', title: 'Olympic học đường', summary: 'Câu đúng nhận một vé môn. Ba vé đổi một huy chương.', name: 'olympic', color: '#e2a322', withAction: true },
  { id: 'space-race', prefix: 'space', title: 'Đua tàu vũ trụ', summary: 'Đúng cộng 2 nhiên liệu. Đốt 2 nhiên liệu để lên một quỹ đạo.', name: 'tàu vũ trụ', color: '#1f6f93', withAction: true },
  { id: 'civilization', prefix: 'civ', title: 'Nền văn minh', summary: 'Câu đúng lần lượt cộng lương thực, tín ngưỡng, khoa học. Đủ 4 mỗi nguồn thì vào hoàng kim.', name: 'văn minh', color: '#e2a322', withAction: false },
  { id: 'tech-empire', prefix: 'tech', title: 'Đế chế công nghệ', summary: 'Câu đúng cộng điểm nghiên cứu bằng độ khó. 5 điểm mở một công nghệ.', name: 'công nghệ', color: '#1f6f93', withAction: true },
  { id: 'island-war', prefix: 'island', title: 'Đại chiến hải đảo', summary: 'Câu đúng được một lượt do thám. Dùng nó để lập một đảo.', name: 'hải đảo', color: '#0f6e62', withAction: true },
  { id: 'future-city', prefix: 'future', title: 'Thành phố tương lai', summary: 'Câu đúng cộng năng lượng. Dựng khu nhà tốn 2 năng lượng. Sai tăng bức xúc.', name: 'thành phố tương lai', color: '#6b2d5b', withAction: true },
  { id: 'dungeon', prefix: 'dungeon', title: 'Dungeon Explorer', summary: 'Câu đúng nhận chìa khóa. Mở cửa tốn một chìa. Sai làm rơi chìa.', name: 'hầm ngục', color: '#243044', withAction: true },
  { id: 'rpg-world', prefix: 'rpg', title: 'Thế giới RPG', summary: 'Đúng cộng 10 kinh nghiệm. 20 điểm lên một cấp.', name: 'RPG', color: '#6b2d5b', withAction: true },
  { id: 'time-travel', prefix: 'time', title: 'Du hành thời gian', summary: 'Câu sắp xếp nhảy hai thời đại. Câu đúng khác nhảy một. Sai lùi một.', name: 'thời gian', color: '#1f6f93', withAction: false },
  { id: 'ocean', prefix: 'ocean', title: 'Thám hiểm đại dương', summary: 'Câu đúng lặn sâu hơn. Câu khó còn ghi một loài mới. Sai thì nổi lên.', name: 'đại dương', color: '#1f6f93', withAction: false },
  { id: 'treasure', prefix: 'treasure', title: 'Săn kho báu', summary: 'Câu đúng thêm manh mối. Đào tốn 2 manh mối và mở một rương.', name: 'kho báu', color: '#e2a322', withAction: true },
  { id: 'magic-academy', prefix: 'academy', title: 'Học viện phép thuật', summary: 'Câu đúng thêm một rune. Hai rune thi triển một phép.', name: 'học viện', color: '#6b2d5b', withAction: true },
  { id: 'planet-rescue', prefix: 'planet', title: 'Giải cứu hành tinh', summary: 'Câu đúng cứu một hành tinh. Lặp cùng loại câu thì thành khủng hoảng thay vì cứu.', name: 'hành tinh', color: '#0f6e62', withAction: false },
  { id: 'deserted-island', prefix: 'deserted', title: 'Đảo hoang', summary: 'Câu đúng chọn uống, ăn hoặc dựng chỗ trú. Dựng chỗ trú tốn nước và thức ăn. Sai mất nước.', name: 'đảo hoang', color: '#e2a322', withAction: true },
  { id: 'spaceship-rescue', prefix: 'ship', title: 'Giải cứu tàu vũ trụ', summary: 'Câu đúng sửa một hệ đang hỏng. Sai làm hỏng thêm một hệ.', name: 'tàu hỏng', color: '#243044', withAction: false },
  { id: 'city-rescue', prefix: 'rescue', title: 'Giải cứu thành phố', summary: 'Câu đúng dập một đám cháy. Sai nhóm thêm một đám, tối đa 5.', name: 'cứu thành phố', color: '#d84a2f', withAction: false },
  { id: 'survival-train', prefix: 'train', title: 'Chuyến tàu sinh tồn', summary: 'Câu đúng tăng ổn định. Tách toa tốn 2 ổn định và cứu một toa. Sai giảm ổn định.', name: 'tàu sinh tồn', color: '#1f6f93', withAction: true },
  { id: 'mystery-agent', prefix: 'agent', title: 'Điệp viên bí ẩn', summary: 'Câu đúng thêm manh mối. Kết luận tốn 3 manh mối. Sai xóa hết manh mối.', name: 'điệp viên', color: '#243044', withAction: true },
  { id: 'city-architect', prefix: 'architect', title: 'Kiến trúc sư thành phố', summary: 'Câu đúng nhận một ô đất. Hai ô đổi một công viên.', name: 'kiến trúc', color: '#0f6e62', withAction: true },
  { id: 'software-company', prefix: 'software', title: 'Software Company', summary: 'Câu đúng sửa một lỗi. Chỉ phát hành khi không còn lỗi, rồi sprint mới có 2 lỗi.', name: 'phần mềm', color: '#1f6f93', withAction: true },
  { id: 'school-detective', prefix: 'detective', title: 'Thám tử học đường', summary: 'Câu đúng thêm chứng cứ. Lập thuyết khi đủ 2 chứng cứ và chưa mâu thuẫn. Sai tạo mâu thuẫn.', name: 'thám tử', color: '#6b2d5b', withAction: true },
  { id: 'logic-factory', prefix: 'logic', title: 'Logic Factory', summary: 'Câu đúng thêm một cổng. Nối dây tốn 2 cổng. Sai làm mất một cổng.', name: 'logic', color: '#e2a322', withAction: true },
  { id: 'knowledge-graph', prefix: 'graph', title: 'Kết nối kiến thức', summary: 'Câu đúng thêm một nút. Nối khái niệm tốn 2 nút và tạo một cạnh.', name: 'đồ thị', color: '#0f6e62', withAction: true },
  { id: 'ai-roleplay', prefix: 'roleplay', title: 'AI Roleplay', summary: 'Câu đúng thêm một lượt thoại, tối đa 4. Sai gỡ một lượt.', name: 'nhập vai', color: '#6b2d5b', withAction: false },
  { id: 'inventor', prefix: 'inventor', title: 'Nhà phát minh', summary: 'Câu đúng thêm một phác thảo. Dựng mẫu tốn 2 phác thảo. Sai xé một phác thảo.', name: 'phát minh', color: '#d84a2f', withAction: true },
  { id: 'tv-show', prefix: 'tv', title: 'Chương trình truyền hình', summary: 'Câu đúng chọn vai dẫn chương trình, khách mời hoặc chuyên gia. Mỗi vai một lần.', name: 'truyền hình', color: '#e2a322', withAction: true },
  { id: 'citizen-city', prefix: 'citizen', title: 'Thành phố công dân', summary: 'Câu đúng thêm tiếng nói. Hai tiếng nói ban hành một chính sách. Sai mất một tiếng nói.', name: 'công dân', color: '#0f6e62', withAction: true },
];

for (const scene of restScenes) {
  byTemplate[scene.id] = scenePack(scene.prefix, scene.name, scene.color);
}

export function assetsFor(templateId: string): AssetManifestEntry[] {
  return byTemplate[templateId] ?? [];
}

export function getAsset(templateId: string, key: string): AssetManifestEntry {
  const found = assetsFor(templateId).find((entry) => entry.key === key);
  if (!found) throw new Error(`Thiếu asset ${templateId}/${key}`);
  return found;
}

export function assetFilePath(templateId: string, entry: AssetManifestEntry): string {
  return `/assets/${templateId}/${entry.key}.${entry.format}`;
}

function scenePack(prefix: string, name: string, color: string): AssetManifestEntry[] {
  return [
    asset(`${prefix}.background.play`, 'background', `Nền ${name} cách điệu trong lớp học. Chưa có tranh chính thức.`, `Nền ${name}`, 1920, 1080, '16:9', 'webp', 'rect', color, prefix.slice(0, 4).toUpperCase()),
    asset(`${prefix}.background.explain`, 'background', `Nền tĩnh khi giải thích ở mẫu ${name}.`, `Nền giải thích ${name}`, 1920, 1080, '16:9', 'webp', 'rect', '#241826', 'GIẢI'),
    asset(`${prefix}.character.hero`, 'character', `Nhân vật giữ chỗ cho ${name}, không bạo lực đồ họa.`, name, 512, 512, '1:1', 'png', 'circle', color, name.slice(0, 1).toUpperCase()),
    asset(`${prefix}.icon.mark`, 'icon', `Biểu tượng ${name}.`, name, 128, 128, '1:1', 'png', 'circle', color, '•'),
  ];
}

function asset(
  key: string,
  kind: AssetKind,
  intended: string,
  alt: string,
  width: number,
  height: number,
  aspectRatio: string,
  format: AssetFormat,
  shape: AssetShape,
  color: string,
  label: string,
): AssetManifestEntry {
  return { key, kind, intended, alt, width, height, aspectRatio, format, shape, color, label };
}
