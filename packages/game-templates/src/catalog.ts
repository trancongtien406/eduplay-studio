import type { ItemType, PlayMode } from '@eduplay/contracts';

export interface CatalogEntry {
  id: string;
  number: number;
  group: 'combat' | 'strategy' | 'simulation' | 'puzzle';
  name: string;
  mechanic: string;
  available: boolean;
  supportedModes: PlayMode[];
  interactionTypes: ItemType[];
}

const soon = (
  number: number,
  id: string,
  group: CatalogEntry['group'],
  name: string,
  mechanic: string,
): CatalogEntry => ({
  id,
  number,
  group,
  name,
  mechanic,
  available: false,
  supportedModes: ['INDIVIDUAL'],
  interactionTypes: ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER', 'ORDERING'],
});

/** Full 64-template catalog. Only entries with available:true have a ruleset in this build. */
export const catalog: CatalogEntry[] = [
  {
    id: 'knowledge-fighter',
    number: 1,
    group: 'combat',
    name: 'Đấu võ học đường',
    mechanic: 'Trả lời đúng để chọn tấn công hoặc khiên. Sửa sai hồi máu. Ba lần đúng liên tiếp mở combo.',
    available: true,
    supportedModes: ['HOST_ONLY', 'INDIVIDUAL', 'TEAM'],
    interactionTypes: ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER', 'ORDERING'],
  },
  soon(2, 'mage-war', 'combat', 'Đại chiến pháp sư', 'Chọn phép sau khi tích mana bằng nhiệm vụ.'),
  soon(3, 'robot-battle', 'combat', 'Robot Battle', 'Kiến thức mở linh kiện và kỹ năng robot.'),
  soon(4, 'beast-arena', 'combat', 'Đấu trường quái thú', 'Thu thập và phối hợp khắc chế.'),
  soon(5, 'ninja-war', 'combat', 'Đại chiến ninja', 'Vượt bẫy theo thử thách.'),
  soon(6, 'element-warrior', 'combat', 'Chiến binh nguyên tố', 'Chọn nguyên tố theo tính chất.'),
  soon(7, 'boss-raid', 'combat', 'Boss Raid', 'Cả lớp góp sát thương theo vai trò.'),
  soon(8, 'card-arena', 'combat', 'Đấu trường thẻ bài', 'Trả lời để rút thẻ và xây bộ bài.'),
  {
    id: 'knowledge-race',
    number: 9,
    group: 'combat',
    name: 'Đua xe tri thức',
    mechanic: 'Câu đúng tiến 10, đúng một phần tiến 5, sửa sai tiến 3. Bài khó tích nitro dùng một lần.',
    available: true,
    supportedModes: ['HOST_ONLY', 'INDIVIDUAL', 'TEAM'],
    interactionTypes: ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER', 'ORDERING'],
  },
  soon(10, 'knowledge-soccer', 'combat', 'Bóng đá tri thức', 'Chuyền, sút, thủ theo nhiệm vụ.'),
  soon(11, 'knowledge-basketball', 'combat', 'Bóng rổ', 'Nhiệm vụ tạo cơ hội ném rổ.'),
  soon(12, 'boat-race', 'combat', 'Đua thuyền', 'Phối hợp vai trò để tăng tốc.'),
  soon(13, 'marathon', 'combat', 'Marathon', 'Tiến theo độ chính xác và tiến bộ.'),
  soon(14, 'mountain-climb', 'combat', 'Leo núi', 'Vượt địa hình bằng bài giải.'),
  soon(15, 'school-olympics', 'combat', 'Olympic học đường', 'Nhiều mini-game theo mục tiêu.'),
  soon(16, 'space-race', 'combat', 'Đua tàu vũ trụ', 'Nạp nhiên liệu và chọn quỹ đạo.'),
  soon(17, 'kingdom-builder', 'strategy', 'Xây dựng vương quốc', 'Kiếm tài nguyên và cân đối công trình.'),
  soon(18, 'siege', 'strategy', 'Công thành chiến', 'Tấn công và phòng thủ theo lượt.'),
  soon(19, 'tower-defense', 'strategy', 'Tower Defense', 'Vàng từ câu đúng, đặt tháp trên lưới.'),
  soon(20, 'territory', 'strategy', 'Chiếm lãnh thổ', 'Hoàn thành nhiệm vụ để giữ ô bản đồ.'),
  soon(21, 'civilization', 'strategy', 'Nền văn minh', 'Phát triển xã hội qua lựa chọn.'),
  soon(22, 'tech-empire', 'strategy', 'Đế chế công nghệ', 'Mở cây nghiên cứu.'),
  soon(23, 'island-war', 'strategy', 'Đại chiến hải đảo', 'Khám phá và xây căn cứ.'),
  soon(24, 'future-city', 'strategy', 'Thành phố tương lai', 'Cân bằng dân số, năng lượng, giao thông.'),
  soon(25, 'dungeon', 'strategy', 'Dungeon Explorer', 'Giải đố để mở cửa.'),
  soon(26, 'rpg-world', 'strategy', 'Thế giới RPG', 'Nhiệm vụ mở khu vực.'),
  soon(27, 'egypt', 'strategy', 'Thám hiểm Ai Cập', 'Giải mã bằng dữ kiện lịch sử.'),
  soon(28, 'time-travel', 'strategy', 'Du hành thời gian', 'Xếp sự kiện theo bối cảnh.'),
  soon(29, 'ocean', 'strategy', 'Thám hiểm đại dương', 'Phân loại sinh vật và hệ sinh thái.'),
  soon(30, 'treasure', 'strategy', 'Săn kho báu', 'Mỗi thử thách cho một manh mối.'),
  soon(31, 'magic-academy', 'strategy', 'Học viện phép thuật', 'Mở phép theo cây kiến thức.'),
  soon(32, 'planet-rescue', 'strategy', 'Giải cứu hành tinh', 'Mỗi hành tinh là một chủ đề.'),
  soon(33, 'deserted-island', 'simulation', 'Đảo hoang', 'Quản lý nước, thức ăn, nơi trú.'),
  soon(34, 'spaceship-rescue', 'simulation', 'Giải cứu tàu vũ trụ', 'Chia vai sửa hệ thống.'),
  soon(35, 'maze', 'simulation', 'Mê cung', 'Chọn đường bằng câu đố.'),
  soon(36, 'escape-room', 'simulation', 'Escape Room', 'Mở khóa theo đồ thị manh mối.'),
  soon(37, 'city-rescue', 'simulation', 'Giải cứu thành phố', 'Phối hợp nguồn lực.'),
  soon(38, 'survival-train', 'simulation', 'Chuyến tàu sinh tồn', 'Mỗi nhóm một hệ thống.'),
  soon(39, 'tree-of-life', 'simulation', 'Cây sự sống', 'Cân bằng hệ sinh thái.'),
  soon(40, 'mystery-agent', 'simulation', 'Điệp viên bí ẩn', 'Đối chiếu dữ liệu và suy luận.'),
  soon(41, 'startup', 'simulation', 'Startup Simulator', 'Giá, sản lượng, marketing theo vòng.'),
  soon(42, 'investor', 'simulation', 'Nhà đầu tư giả lập', 'Phân bổ vốn ảo và giải thích rủi ro.'),
  soon(43, 'restaurant', 'simulation', 'Quản lý nhà hàng', 'Tồn kho, giá vốn, phục vụ.'),
  soon(44, 'hospital', 'simulation', 'Bệnh viện ảo', 'Ca bệnh mô phỏng có giám sát.'),
  soon(45, 'courtroom', 'simulation', 'Phiên tòa giả lập', 'Chứng cứ và lập luận.'),
  soon(46, 'city-architect', 'simulation', 'Kiến trúc sư thành phố', 'Thiết kế theo ràng buộc.'),
  soon(47, 'logistics', 'simulation', 'Logistics Simulator', 'Tối ưu tuyến và tải trọng.'),
  soon(48, 'software-company', 'simulation', 'Software Company', 'Ước lượng, chia việc, xử lý lỗi.'),
  soon(49, 'school-detective', 'puzzle', 'Thám tử học đường', 'Kiểm chứng giả thuyết.'),
  soon(50, 'knowledge-puzzle', 'puzzle', 'Ghép hình kiến thức', 'Hoàn thành mảnh bằng nhiệm vụ.'),
  soon(51, 'safe-crack', 'puzzle', 'Giải mã két sắt', 'Tổng hợp đáp án thành mã.'),
  soon(52, 'memory-battle', 'puzzle', 'Memory Battle', 'Ghép khái niệm và định nghĩa.'),
  soon(53, 'logic-factory', 'puzzle', 'Logic Factory', 'Sắp xếp điều kiện và quy trình.'),
  soon(54, 'virtual-lab', 'puzzle', 'Phòng thí nghiệm bí ẩn', 'Đổi biến và quan sát.'),
  soon(55, 'wisdom-tower', 'puzzle', 'Tòa tháp trí tuệ', 'Tầng nhiệm vụ tăng độ khó.'),
  soon(56, 'knowledge-graph', 'puzzle', 'Kết nối kiến thức', 'Xây đồ thị khái niệm.'),
  soon(57, 'debate', 'puzzle', 'Đấu trường tranh biện', 'Lập luận theo rubric.'),
  soon(58, 'summit', 'puzzle', 'Hội nghị quốc tế', 'Nhập vai và thương lượng.'),
  soon(59, 'ai-roleplay', 'puzzle', 'AI Roleplay', 'Hội thoại trong tình huống giới hạn.'),
  soon(60, 'relay-story', 'puzzle', 'Kể chuyện tiếp sức', 'Mỗi người nối một đoạn.'),
  soon(61, 'inventor', 'puzzle', 'Nhà phát minh', 'Đề xuất và thử giải pháp.'),
  soon(62, 'tv-show', 'puzzle', 'Chương trình truyền hình', 'Vai MC, thí sinh, chuyên gia.'),
  soon(63, 'citizen-city', 'puzzle', 'Thành phố công dân', 'Quyết định theo vai trò.'),
  soon(64, 'world-director', 'puzzle', 'Đạo diễn thế giới', 'Cốt truyện phân nhánh.'),
];

for (const entry of catalog) {
  entry.available = true;
  entry.supportedModes = ['HOST_ONLY', 'INDIVIDUAL', 'TEAM', 'HYBRID'];
}
