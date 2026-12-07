# Tài sản hình ảnh

Mọi hình — nhân vật, nền, biểu tượng, minh họa giao diện — đi qua assetManifest của template (hoặc manifest `platform` cho vỏ ứng dụng). Tranh đã duyệt đã được cài cho nền tảng, đấu võ, đua xe, 28 mẫu lô 2–4 và 34 mẫu lô 5 bên dưới. Khi chưa có file, giao diện vẽ hình khối theo `shape` và `color`.

Đặt file đúng tên rồi chạy `pnpm assets:index`. Không cần sửa component. Nền dùng `object-fit: cover` trong khung 16:9. Nhân vật và biểu tượng dùng `object-fit: contain`.

- Thư mục: `apps/web/public/assets/<templateId>/<key>.<format>`
- Chỉ số: `apps/web/public/assets/index.json`

## platform

| Key | Nội dung dự kiến | Kích thước | Tỉ lệ | Định dạng |
| --- | --- | --- | --- | --- |
| `platform.brand.mark` | Dấu vuông bo tròn, chữ EP trên nền son, không chi tiết cảnh. | 256×256 | 1:1 | png |
| `platform.brand.hero` | Lớp học nhìn từ cuối phòng: bảng lớn thành màn chơi, học sinh chỉ là bóng người, không chân dung thật. | 1600×900 | 16:9 | webp |
| `platform.icon.library` | Biểu tượng chồng thẻ câu hỏi. | 128×128 | 1:1 | png |
| `platform.icon.catalog` | Biểu tượng lưới các mẫu game. | 128×128 | 1:1 | png |
| `platform.icon.host` | Biểu tượng bục giáo viên. | 128×128 | 1:1 | png |
| `platform.icon.display` | Biểu tượng màn chiếu. | 128×128 | 1:1 | png |
| `platform.icon.join` | Biểu tượng cửa phòng và mã. | 128×128 | 1:1 | png |
| `platform.icon.report` | Biểu tượng hai cột: học tập và trò chơi. | 128×128 | 1:1 | png |
| `platform.empty.library` | Bàn giáo viên trống, vài thẻ giấy chưa viết. | 800×600 | 4:3 | webp |
| `platform.empty.session` | Sảnh trống với hai ghế đội. | 800×600 | 4:3 | webp |

## knowledge-fighter

| Key | Nội dung dự kiến | Kích thước | Tỉ lệ | Định dạng |
| --- | --- | --- | --- | --- |
| `fighter.background.arena` | Sàn võ đường học đường cách điệu, phẳng, không bạo lực đồ họa. | 1920×1080 | 16:9 | webp |
| `fighter.background.explain` | Nền tĩnh để đọc lời giải, ít chi tiết. | 1920×1080 | 16:9 | webp |
| `fighter.character.red` | Linh vật đội đỏ, dáng đứng thân thiện, nhìn ngang, không vũ khí thật. | 512×512 | 1:1 | png |
| `fighter.character.blue` | Linh vật đội lam, cùng ngôn ngữ hình với đội đỏ. | 512×512 | 1:1 | png |
| `fighter.icon.attack` | Biểu tượng ra đòn, hình học, không máu. | 128×128 | 1:1 | png |
| `fighter.icon.shield` | Biểu tượng khiên tròn. | 128×128 | 1:1 | png |
| `fighter.icon.combo` | Ba tia ngắn xếp thành một dấu. | 128×128 | 1:1 | png |
| `fighter.icon.support` | Hai vòng lồng nhau, hành động hỗ trợ. | 128×128 | 1:1 | png |
| `fighter.icon.heal` | Dấu cộng trong vòng, hồi sau khi sửa sai. | 128×128 | 1:1 | png |
| `fighter.ui.energy` | Chấm năng lượng nhỏ. | 64×64 | 1:1 | png |
| `fighter.ui.hp` | Chấm sinh lực nhỏ. | 64×64 | 1:1 | png |

## knowledge-race

| Key | Nội dung dự kiến | Kích thước | Tỉ lệ | Định dạng |
| --- | --- | --- | --- | --- |
| `race.background.track` | Đường đua sân trường nhìn nghiêng, vạch kẻ rõ, không khán đài đông. | 1920×1080 | 16:9 | webp |
| `race.background.explain` | Nền vạch đích đã nguội, dùng khi giải thích. | 1920×1080 | 16:9 | webp |
| `race.character.car-red` | Xe nhìn nghiêng màu đỏ, bánh đơn giản, không logo hãng. | 512×256 | 2:1 | png |
| `race.character.car-blue` | Xe nhìn nghiêng màu lam, cùng khung với xe đỏ. | 512×256 | 2:1 | png |
| `race.character.car-gold` | Xe nhìn nghiêng màu vàng. | 512×256 | 2:1 | png |
| `race.character.car-teal` | Xe nhìn nghiêng màu teal. | 512×256 | 2:1 | png |
| `race.prop.finish` | Cờ ô vuông đích, đứng dọc. | 256×512 | 1:2 | png |
| `race.icon.nitro` | Bình nitro cách điệu. | 128×128 | 1:1 | png |
| `race.icon.checkpoint` | Cờ checkpoint nhỏ. | 128×128 | 1:1 | png |
| `race.ui.position` | Mốc vị trí trên đường. | 64×64 | 1:1 | png |

## avatar-pack-cartoon

Gói tùy chọn, tắt được theo trường hoặc theo phòng. Ảnh gốc EduPlay (cáo, xe) dùng lại key đã có ở `knowledge-fighter` và `knowledge-race`.

| Key | Nội dung dự kiến | Kích thước | Tỉ lệ | Định dạng |
| --- | --- | --- | --- | --- |
| `avatar.cartoon.mario` | Mario | 512×512 | 1:1 | png |
| `avatar.cartoon.pikachu` | Pikachu | 512×512 | 1:1 | png |
| `avatar.cartoon.nobita` | Nobita | 512×512 | 1:1 | png |
| `avatar.cartoon.doraemon` | Doraemon | 512×512 | 1:1 | png |
| `avatar.cartoon.spiderman` | Người Nhện | 512×512 | 1:1 | png |
| `avatar.cartoon.hellokitty` | Hello Kitty | 512×512 | 1:1 | png |
| `avatar.cartoon.jerry` | Jerry | 512×512 | 1:1 | png |
| `avatar.cartoon.spongebob` | SpongeBob | 512×512 | 1:1 | png |
| `avatar.cartoon.naruto` | Naruto | 512×512 | 1:1 | png |
| `avatar.cartoon.luffy` | Luffy | 512×512 | 1:1 | png |
| `avatar.cartoon.elsa` | Elsa | 512×512 | 1:1 | png |
| `avatar.cartoon.conan` | Conan | 512×512 | 1:1 | png |
| `avatar.cartoon.shin` | Shin | 512×512 | 1:1 | png |
| `avatar.cartoon.tom` | Tom | 512×512 | 1:1 | png |
| `avatar.cartoon.minion` | Minion | 512×512 | 1:1 | png |
| `avatar.cartoon.sonic` | Sonic | 512×512 | 1:1 | png |

## boss-raid

Đã cài tranh duyệt.

| Key | Nội dung dự kiến | Kích thước | Tỉ lệ | Định dạng |
| --- | --- | --- | --- | --- |
| `boss.background.lair` | Hang động lớp học cách điệu, boss hư cấu ở cuối phòng. | 1920×1080 | 16:9 | webp |
| `boss.background.explain` | Nền tĩnh sau khi boss bị đánh, để đọc lời giải. | 1920×1080 | 16:9 | webp |
| `boss.character.boss` | Boss hư cấu, không bạo lực đồ họa. | 512×512 | 1:1 | png |
| `boss.icon.hit` | Biểu tượng đòn đánh vào boss. | 128×128 | 1:1 | png |

Đã cài tranh duyệt cho các mẫu dưới đây.

| Key | Nội dung dự kiến | Kích thước | Tỉ lệ | Định dạng |
| --- | --- | --- | --- | --- |
| `tower.background.play` | Nền tháp phòng thủ cách điệu trong lớp học. | 1920×1080 | 16:9 | webp |
| `tower.background.explain` | Nền tĩnh khi giải thích ở mẫu tháp phòng thủ. | 1920×1080 | 16:9 | webp |
| `tower.character.hero` | Nhân vật đã duyệt của tháp phòng thủ. | 512×512 | 1:1 | png |
| `tower.icon.mark` | Biểu tượng tháp phòng thủ. | 128×128 | 1:1 | png |
| `kingdom.background.play` | Nền vương quốc cách điệu trong lớp học. | 1920×1080 | 16:9 | webp |
| `kingdom.background.explain` | Nền tĩnh khi giải thích ở mẫu vương quốc. | 1920×1080 | 16:9 | webp |
| `kingdom.character.hero` | Nhân vật đã duyệt của vương quốc. | 512×512 | 1:1 | png |
| `kingdom.icon.mark` | Biểu tượng vương quốc. | 128×128 | 1:1 | png |
| `escape.background.play` | Nền phòng thoát cách điệu trong lớp học. | 1920×1080 | 16:9 | webp |
| `escape.background.explain` | Nền tĩnh khi giải thích ở mẫu phòng thoát. | 1920×1080 | 16:9 | webp |
| `escape.character.hero` | Nhân vật đã duyệt của phòng thoát. | 512×512 | 1:1 | png |
| `escape.icon.mark` | Biểu tượng phòng thoát. | 128×128 | 1:1 | png |
| `puzzle.background.play` | Nền ghép hình cách điệu trong lớp học. | 1920×1080 | 16:9 | webp |
| `puzzle.background.explain` | Nền tĩnh khi giải thích ở mẫu ghép hình. | 1920×1080 | 16:9 | webp |
| `puzzle.character.hero` | Nhân vật đã duyệt của ghép hình. | 512×512 | 1:1 | png |
| `puzzle.icon.mark` | Biểu tượng ghép hình. | 128×128 | 1:1 | png |
| `lab.background.play` | Nền phòng thí nghiệm cách điệu trong lớp học. | 1920×1080 | 16:9 | webp |
| `lab.background.explain` | Nền tĩnh khi giải thích ở mẫu phòng thí nghiệm. | 1920×1080 | 16:9 | webp |
| `lab.character.hero` | Nhân vật đã duyệt của phòng thí nghiệm. | 512×512 | 1:1 | png |
| `lab.icon.mark` | Biểu tượng phòng thí nghiệm. | 128×128 | 1:1 | png |
| `climb.background.play` | Nền leo núi cách điệu trong lớp học. | 1920×1080 | 16:9 | webp |
| `climb.background.explain` | Nền tĩnh khi giải thích ở mẫu leo núi. | 1920×1080 | 16:9 | webp |
| `climb.character.hero` | Nhân vật đã duyệt của leo núi. | 512×512 | 1:1 | png |
| `climb.icon.mark` | Biểu tượng leo núi. | 128×128 | 1:1 | png |
| `startup.background.play` | Nền startup cách điệu trong lớp học. | 1920×1080 | 16:9 | webp |
| `startup.background.explain` | Nền tĩnh khi giải thích ở mẫu startup. | 1920×1080 | 16:9 | webp |
| `startup.character.hero` | Nhân vật đã duyệt của startup. | 512×512 | 1:1 | png |
| `startup.icon.mark` | Biểu tượng startup. | 128×128 | 1:1 | png |

Đã cài tranh duyệt cho các mẫu dưới đây.

| Key | Nội dung dự kiến | Kích thước | Tỉ lệ | Định dạng |
| --- | --- | --- | --- | --- |
| `card.background.play` | Sàn đấu thẻ bài trong lớp học cách điệu. | 1920×1080 | 16:9 | webp |
| `card.background.explain` | Nền tĩnh khi giải thích đấu thẻ. | 1920×1080 | 16:9 | webp |
| `card.character.hero` | Nhân vật đã duyệt của đấu thẻ. | 512×512 | 1:1 | png |
| `card.icon.mark` | Biểu tượng thẻ bài. | 128×128 | 1:1 | png |
| `soccer.background.play` | Sân bóng trường học cách điệu. | 1920×1080 | 16:9 | webp |
| `soccer.background.explain` | Nền tĩnh khi giải thích bóng đá. | 1920×1080 | 16:9 | webp |
| `soccer.character.hero` | Cầu thủ cách điệu, không logo câu lạc bộ. | 512×512 | 1:1 | png |
| `soccer.icon.mark` | Biểu tượng bóng đá. | 128×128 | 1:1 | png |
| `boat.background.play` | Mặt nước và thuyền lớp học cách điệu. | 1920×1080 | 16:9 | webp |
| `boat.background.explain` | Nền tĩnh khi giải thích đua thuyền. | 1920×1080 | 16:9 | webp |
| `boat.character.hero` | Thuyền giữ chỗ. | 512×512 | 1:1 | png |
| `boat.icon.mark` | Biểu tượng mái chèo. | 128×128 | 1:1 | png |
| `maze.background.play` | Mê cung hành lang trường cách điệu. | 1920×1080 | 16:9 | webp |
| `maze.background.explain` | Nền tĩnh khi giải thích mê cung. | 1920×1080 | 16:9 | webp |
| `maze.character.hero` | Người đi trong mê cung, giữ chỗ. | 512×512 | 1:1 | png |
| `maze.icon.mark` | Biểu tượng ngã rẽ. | 128×128 | 1:1 | png |
| `egypt.background.play` | Hành lang lăng mộ cách điệu, không hiện vật thật. | 1920×1080 | 16:9 | webp |
| `egypt.background.explain` | Nền tĩnh khi giải thích thám hiểm. | 1920×1080 | 16:9 | webp |
| `egypt.character.hero` | Nhà thám hiểm giữ chỗ. | 512×512 | 1:1 | png |
| `egypt.icon.mark` | Biểu tượng cửa phòng. | 128×128 | 1:1 | png |
| `restaurant.background.play` | Bếp lớp học cách điệu. | 1920×1080 | 16:9 | webp |
| `restaurant.background.explain` | Nền tĩnh khi giải thích nhà hàng. | 1920×1080 | 16:9 | webp |
| `restaurant.character.hero` | Nhân vật bếp giữ chỗ. | 512×512 | 1:1 | png |
| `restaurant.icon.mark` | Biểu tượng suất ăn. | 128×128 | 1:1 | png |
| `hospital.background.play` | Phòng bệnh cách điệu, không hình ảnh y khoa thật. | 1920×1080 | 16:9 | webp |
| `hospital.background.explain` | Nền tĩnh khi giải thích bệnh viện. | 1920×1080 | 16:9 | webp |
| `hospital.character.hero` | Nhân vật y tế giữ chỗ, không dụng cụ thật. | 512×512 | 1:1 | png |
| `hospital.icon.mark` | Biểu tượng ca bệnh. | 128×128 | 1:1 | png |
| `court.background.play` | Phòng xử án lớp học cách điệu. | 1920×1080 | 16:9 | webp |
| `court.background.explain` | Nền tĩnh khi giải thích phiên tòa. | 1920×1080 | 16:9 | webp |
| `court.character.hero` | Nhân vật phiên tòa giữ chỗ. | 512×512 | 1:1 | png |
| `court.icon.mark` | Biểu tượng chứng cứ. | 128×128 | 1:1 | png |
| `memory.background.play` | Bàn thẻ úp trong lớp học. | 1920×1080 | 16:9 | webp |
| `memory.background.explain` | Nền tĩnh khi giải thích ghép trí nhớ. | 1920×1080 | 16:9 | webp |
| `memory.character.hero` | Nhân vật đã duyệt của ghép trí nhớ. | 512×512 | 1:1 | png |
| `memory.icon.mark` | Biểu tượng cặp thẻ. | 128×128 | 1:1 | png |
| `debate.background.play` | Bục tranh biện lớp học. | 1920×1080 | 16:9 | webp |
| `debate.background.explain` | Nền tĩnh khi giải thích tranh biện. | 1920×1080 | 16:9 | webp |
| `debate.character.hero` | Người tranh biện giữ chỗ. | 512×512 | 1:1 | png |
| `debate.icon.mark` | Biểu tượng luận điểm. | 128×128 | 1:1 | png |

| Key | Nội dung dự kiến | Kích thước | Tỉ lệ | Định dạng |
| --- | --- | --- | --- | --- |
| `siege.background.play` | Tường thành lớp học cách điệu, không cảnh chiến tranh thật. | 1920×1080 | 16:9 | webp |
| `siege.background.explain` | Nền tĩnh khi giải thích công thành. | 1920×1080 | 16:9 | webp |
| `siege.character.hero` | Nhân vật đã duyệt của công thành. | 512×512 | 1:1 | png |
| `siege.icon.mark` | Biểu tượng tường. | 128×128 | 1:1 | png |
| `territory.background.play` | Bản đồ ô lớp học. | 1920×1080 | 16:9 | webp |
| `territory.background.explain` | Nền tĩnh khi giải thích lãnh thổ. | 1920×1080 | 16:9 | webp |
| `territory.character.hero` | Nhân vật đã duyệt của lãnh thổ. | 512×512 | 1:1 | png |
| `territory.icon.mark` | Biểu tượng ô bản đồ. | 128×128 | 1:1 | png |
| `tree.background.play` | Cây trong sân trường. | 1920×1080 | 16:9 | webp |
| `tree.background.explain` | Nền tĩnh khi giải thích cây sự sống. | 1920×1080 | 16:9 | webp |
| `tree.character.hero` | Cây giữ chỗ. | 512×512 | 1:1 | png |
| `tree.icon.mark` | Biểu tượng nước, nắng, đất. | 128×128 | 1:1 | png |
| `investor.background.play` | Bàn giấy và biểu đồ cách điệu. | 1920×1080 | 16:9 | webp |
| `investor.background.explain` | Nền tĩnh khi giải thích đầu tư. | 1920×1080 | 16:9 | webp |
| `investor.character.hero` | Nhà đầu tư giữ chỗ, không logo ngân hàng. | 512×512 | 1:1 | png |
| `investor.icon.mark` | Biểu tượng danh mục. | 128×128 | 1:1 | png |
| `logistics.background.play` | Bãi hàng và xe cách điệu. | 1920×1080 | 16:9 | webp |
| `logistics.background.explain` | Nền tĩnh khi giải thích logistics. | 1920×1080 | 16:9 | webp |
| `logistics.character.hero` | Xe hàng giữ chỗ. | 512×512 | 1:1 | png |
| `logistics.icon.mark` | Biểu tượng kiện hàng. | 128×128 | 1:1 | png |
| `safe.background.play` | Két sắt lớp học cách điệu. | 1920×1080 | 16:9 | webp |
| `safe.background.explain` | Nền tĩnh khi giải thích két. | 1920×1080 | 16:9 | webp |
| `safe.character.hero` | Két giữ chỗ. | 512×512 | 1:1 | png |
| `safe.icon.mark` | Biểu tượng chốt. | 128×128 | 1:1 | png |
| `wisdom.background.play` | Tháp tầng trong lớp học. | 1920×1080 | 16:9 | webp |
| `wisdom.background.explain` | Nền tĩnh khi giải thích tháp. | 1920×1080 | 16:9 | webp |
| `wisdom.character.hero` | Người leo tháp giữ chỗ. | 512×512 | 1:1 | png |
| `wisdom.icon.mark` | Biểu tượng tầng. | 128×128 | 1:1 | png |
| `summit.background.play` | Bàn hội nghị lớp học. | 1920×1080 | 16:9 | webp |
| `summit.background.explain` | Nền tĩnh khi giải thích hội nghị. | 1920×1080 | 16:9 | webp |
| `summit.character.hero` | Đại biểu giữ chỗ. | 512×512 | 1:1 | png |
| `summit.icon.mark` | Biểu tượng thỏa thuận. | 128×128 | 1:1 | png |
| `relay.background.play` | Vòng tròn kể chuyện. | 1920×1080 | 16:9 | webp |
| `relay.background.explain` | Nền tĩnh khi giải thích chuyện tiếp sức. | 1920×1080 | 16:9 | webp |
| `relay.character.hero` | Người kể giữ chỗ. | 512×512 | 1:1 | png |
| `relay.icon.mark` | Biểu tượng nhịp chuyện. | 128×128 | 1:1 | png |
| `director.background.play` | Sân khấu phân nhánh cách điệu. | 1920×1080 | 16:9 | webp |
| `director.background.explain` | Nền tĩnh khi giải thích đạo diễn. | 1920×1080 | 16:9 | webp |
| `director.character.hero` | Đạo diễn giữ chỗ. | 512×512 | 1:1 | png |
| `director.icon.mark` | Biểu tượng hai nhánh. | 128×128 | 1:1 | png |


## 34 mẫu lô 5

Đã cài tranh duyệt (nền 1920×1080 webp, nhân vật 512×512 png, biểu tượng 128×128 png).


| `mage.background.play` | Nền pháp sư cách điệu trong lớp học cho Đại chiến pháp sư. | 1920×1080 | 16:9 | webp |
| `mage.background.explain` | Nền tĩnh khi giải thích Đại chiến pháp sư. | 1920×1080 | 16:9 | webp |
| `mage.character.hero` | Nhân vật đã duyệt của Đại chiến pháp sư. | 512×512 | 1:1 | png |
| `mage.icon.mark` | Biểu tượng pháp sư. | 128×128 | 1:1 | png |
| `robot.background.play` | Nền robot cách điệu trong lớp học cho Robot Battle. | 1920×1080 | 16:9 | webp |
| `robot.background.explain` | Nền tĩnh khi giải thích Robot Battle. | 1920×1080 | 16:9 | webp |
| `robot.character.hero` | Nhân vật đã duyệt của Robot Battle. | 512×512 | 1:1 | png |
| `robot.icon.mark` | Biểu tượng robot. | 128×128 | 1:1 | png |
| `beast.background.play` | Nền quái thú cách điệu trong lớp học cho Đấu trường quái thú. | 1920×1080 | 16:9 | webp |
| `beast.background.explain` | Nền tĩnh khi giải thích Đấu trường quái thú. | 1920×1080 | 16:9 | webp |
| `beast.character.hero` | Nhân vật đã duyệt của Đấu trường quái thú. | 512×512 | 1:1 | png |
| `beast.icon.mark` | Biểu tượng quái thú. | 128×128 | 1:1 | png |
| `ninja.background.play` | Nền ninja cách điệu trong lớp học cho Đại chiến ninja. | 1920×1080 | 16:9 | webp |
| `ninja.background.explain` | Nền tĩnh khi giải thích Đại chiến ninja. | 1920×1080 | 16:9 | webp |
| `ninja.character.hero` | Nhân vật đã duyệt của Đại chiến ninja. | 512×512 | 1:1 | png |
| `ninja.icon.mark` | Biểu tượng ninja. | 128×128 | 1:1 | png |
| `element.background.play` | Nền nguyên tố cách điệu trong lớp học cho Chiến binh nguyên tố. | 1920×1080 | 16:9 | webp |
| `element.background.explain` | Nền tĩnh khi giải thích Chiến binh nguyên tố. | 1920×1080 | 16:9 | webp |
| `element.character.hero` | Nhân vật đã duyệt của Chiến binh nguyên tố. | 512×512 | 1:1 | png |
| `element.icon.mark` | Biểu tượng nguyên tố. | 128×128 | 1:1 | png |
| `basket.background.play` | Nền bóng rổ cách điệu trong lớp học cho Bóng rổ. | 1920×1080 | 16:9 | webp |
| `basket.background.explain` | Nền tĩnh khi giải thích Bóng rổ. | 1920×1080 | 16:9 | webp |
| `basket.character.hero` | Nhân vật đã duyệt của Bóng rổ. | 512×512 | 1:1 | png |
| `basket.icon.mark` | Biểu tượng bóng rổ. | 128×128 | 1:1 | png |
| `marathon.background.play` | Nền marathon cách điệu trong lớp học cho Marathon. | 1920×1080 | 16:9 | webp |
| `marathon.background.explain` | Nền tĩnh khi giải thích Marathon. | 1920×1080 | 16:9 | webp |
| `marathon.character.hero` | Nhân vật đã duyệt của Marathon. | 512×512 | 1:1 | png |
| `marathon.icon.mark` | Biểu tượng marathon. | 128×128 | 1:1 | png |
| `olympic.background.play` | Nền olympic cách điệu trong lớp học cho Olympic học đường. | 1920×1080 | 16:9 | webp |
| `olympic.background.explain` | Nền tĩnh khi giải thích Olympic học đường. | 1920×1080 | 16:9 | webp |
| `olympic.character.hero` | Nhân vật đã duyệt của Olympic học đường. | 512×512 | 1:1 | png |
| `olympic.icon.mark` | Biểu tượng olympic. | 128×128 | 1:1 | png |
| `space.background.play` | Nền tàu vũ trụ cách điệu trong lớp học cho Đua tàu vũ trụ. | 1920×1080 | 16:9 | webp |
| `space.background.explain` | Nền tĩnh khi giải thích Đua tàu vũ trụ. | 1920×1080 | 16:9 | webp |
| `space.character.hero` | Nhân vật đã duyệt của Đua tàu vũ trụ. | 512×512 | 1:1 | png |
| `space.icon.mark` | Biểu tượng tàu vũ trụ. | 128×128 | 1:1 | png |
| `civ.background.play` | Nền văn minh cách điệu trong lớp học cho Nền văn minh. | 1920×1080 | 16:9 | webp |
| `civ.background.explain` | Nền tĩnh khi giải thích Nền văn minh. | 1920×1080 | 16:9 | webp |
| `civ.character.hero` | Nhân vật đã duyệt của Nền văn minh. | 512×512 | 1:1 | png |
| `civ.icon.mark` | Biểu tượng văn minh. | 128×128 | 1:1 | png |
| `tech.background.play` | Nền công nghệ cách điệu trong lớp học cho Đế chế công nghệ. | 1920×1080 | 16:9 | webp |
| `tech.background.explain` | Nền tĩnh khi giải thích Đế chế công nghệ. | 1920×1080 | 16:9 | webp |
| `tech.character.hero` | Nhân vật đã duyệt của Đế chế công nghệ. | 512×512 | 1:1 | png |
| `tech.icon.mark` | Biểu tượng công nghệ. | 128×128 | 1:1 | png |
| `island.background.play` | Nền hải đảo cách điệu trong lớp học cho Đại chiến hải đảo. | 1920×1080 | 16:9 | webp |
| `island.background.explain` | Nền tĩnh khi giải thích Đại chiến hải đảo. | 1920×1080 | 16:9 | webp |
| `island.character.hero` | Nhân vật đã duyệt của Đại chiến hải đảo. | 512×512 | 1:1 | png |
| `island.icon.mark` | Biểu tượng hải đảo. | 128×128 | 1:1 | png |
| `future.background.play` | Nền thành phố tương lai cách điệu trong lớp học cho Thành phố tương lai. | 1920×1080 | 16:9 | webp |
| `future.background.explain` | Nền tĩnh khi giải thích Thành phố tương lai. | 1920×1080 | 16:9 | webp |
| `future.character.hero` | Nhân vật đã duyệt của Thành phố tương lai. | 512×512 | 1:1 | png |
| `future.icon.mark` | Biểu tượng thành phố tương lai. | 128×128 | 1:1 | png |
| `dungeon.background.play` | Nền hầm ngục cách điệu trong lớp học cho Dungeon Explorer. | 1920×1080 | 16:9 | webp |
| `dungeon.background.explain` | Nền tĩnh khi giải thích Dungeon Explorer. | 1920×1080 | 16:9 | webp |
| `dungeon.character.hero` | Nhân vật đã duyệt của Dungeon Explorer. | 512×512 | 1:1 | png |
| `dungeon.icon.mark` | Biểu tượng hầm ngục. | 128×128 | 1:1 | png |
| `rpg.background.play` | Nền RPG cách điệu trong lớp học cho Thế giới RPG. | 1920×1080 | 16:9 | webp |
| `rpg.background.explain` | Nền tĩnh khi giải thích Thế giới RPG. | 1920×1080 | 16:9 | webp |
| `rpg.character.hero` | Nhân vật đã duyệt của Thế giới RPG. | 512×512 | 1:1 | png |
| `rpg.icon.mark` | Biểu tượng RPG. | 128×128 | 1:1 | png |
| `time.background.play` | Nền thời gian cách điệu trong lớp học cho Du hành thời gian. | 1920×1080 | 16:9 | webp |
| `time.background.explain` | Nền tĩnh khi giải thích Du hành thời gian. | 1920×1080 | 16:9 | webp |
| `time.character.hero` | Nhân vật đã duyệt của Du hành thời gian. | 512×512 | 1:1 | png |
| `time.icon.mark` | Biểu tượng thời gian. | 128×128 | 1:1 | png |
| `ocean.background.play` | Nền đại dương cách điệu trong lớp học cho Thám hiểm đại dương. | 1920×1080 | 16:9 | webp |
| `ocean.background.explain` | Nền tĩnh khi giải thích Thám hiểm đại dương. | 1920×1080 | 16:9 | webp |
| `ocean.character.hero` | Nhân vật đã duyệt của Thám hiểm đại dương. | 512×512 | 1:1 | png |
| `ocean.icon.mark` | Biểu tượng đại dương. | 128×128 | 1:1 | png |
| `treasure.background.play` | Nền kho báu cách điệu trong lớp học cho Săn kho báu. | 1920×1080 | 16:9 | webp |
| `treasure.background.explain` | Nền tĩnh khi giải thích Săn kho báu. | 1920×1080 | 16:9 | webp |
| `treasure.character.hero` | Nhân vật đã duyệt của Săn kho báu. | 512×512 | 1:1 | png |
| `treasure.icon.mark` | Biểu tượng kho báu. | 128×128 | 1:1 | png |
| `academy.background.play` | Nền học viện cách điệu trong lớp học cho Học viện phép thuật. | 1920×1080 | 16:9 | webp |
| `academy.background.explain` | Nền tĩnh khi giải thích Học viện phép thuật. | 1920×1080 | 16:9 | webp |
| `academy.character.hero` | Nhân vật đã duyệt của Học viện phép thuật. | 512×512 | 1:1 | png |
| `academy.icon.mark` | Biểu tượng học viện. | 128×128 | 1:1 | png |
| `planet.background.play` | Nền hành tinh cách điệu trong lớp học cho Giải cứu hành tinh. | 1920×1080 | 16:9 | webp |
| `planet.background.explain` | Nền tĩnh khi giải thích Giải cứu hành tinh. | 1920×1080 | 16:9 | webp |
| `planet.character.hero` | Nhân vật đã duyệt của Giải cứu hành tinh. | 512×512 | 1:1 | png |
| `planet.icon.mark` | Biểu tượng hành tinh. | 128×128 | 1:1 | png |
| `deserted.background.play` | Nền đảo hoang cách điệu trong lớp học cho Đảo hoang. | 1920×1080 | 16:9 | webp |
| `deserted.background.explain` | Nền tĩnh khi giải thích Đảo hoang. | 1920×1080 | 16:9 | webp |
| `deserted.character.hero` | Nhân vật đã duyệt của Đảo hoang. | 512×512 | 1:1 | png |
| `deserted.icon.mark` | Biểu tượng đảo hoang. | 128×128 | 1:1 | png |
| `ship.background.play` | Nền tàu hỏng cách điệu trong lớp học cho Giải cứu tàu vũ trụ. | 1920×1080 | 16:9 | webp |
| `ship.background.explain` | Nền tĩnh khi giải thích Giải cứu tàu vũ trụ. | 1920×1080 | 16:9 | webp |
| `ship.character.hero` | Nhân vật đã duyệt của Giải cứu tàu vũ trụ. | 512×512 | 1:1 | png |
| `ship.icon.mark` | Biểu tượng tàu hỏng. | 128×128 | 1:1 | png |
| `rescue.background.play` | Nền cứu thành phố cách điệu trong lớp học cho Giải cứu thành phố. | 1920×1080 | 16:9 | webp |
| `rescue.background.explain` | Nền tĩnh khi giải thích Giải cứu thành phố. | 1920×1080 | 16:9 | webp |
| `rescue.character.hero` | Nhân vật đã duyệt của Giải cứu thành phố. | 512×512 | 1:1 | png |
| `rescue.icon.mark` | Biểu tượng cứu thành phố. | 128×128 | 1:1 | png |
| `train.background.play` | Nền tàu sinh tồn cách điệu trong lớp học cho Chuyến tàu sinh tồn. | 1920×1080 | 16:9 | webp |
| `train.background.explain` | Nền tĩnh khi giải thích Chuyến tàu sinh tồn. | 1920×1080 | 16:9 | webp |
| `train.character.hero` | Nhân vật đã duyệt của Chuyến tàu sinh tồn. | 512×512 | 1:1 | png |
| `train.icon.mark` | Biểu tượng tàu sinh tồn. | 128×128 | 1:1 | png |
| `agent.background.play` | Nền điệp viên cách điệu trong lớp học cho Điệp viên bí ẩn. | 1920×1080 | 16:9 | webp |
| `agent.background.explain` | Nền tĩnh khi giải thích Điệp viên bí ẩn. | 1920×1080 | 16:9 | webp |
| `agent.character.hero` | Nhân vật đã duyệt của Điệp viên bí ẩn. | 512×512 | 1:1 | png |
| `agent.icon.mark` | Biểu tượng điệp viên. | 128×128 | 1:1 | png |
| `architect.background.play` | Nền kiến trúc cách điệu trong lớp học cho Kiến trúc sư thành phố. | 1920×1080 | 16:9 | webp |
| `architect.background.explain` | Nền tĩnh khi giải thích Kiến trúc sư thành phố. | 1920×1080 | 16:9 | webp |
| `architect.character.hero` | Nhân vật đã duyệt của Kiến trúc sư thành phố. | 512×512 | 1:1 | png |
| `architect.icon.mark` | Biểu tượng kiến trúc. | 128×128 | 1:1 | png |
| `software.background.play` | Nền phần mềm cách điệu trong lớp học cho Software Company. | 1920×1080 | 16:9 | webp |
| `software.background.explain` | Nền tĩnh khi giải thích Software Company. | 1920×1080 | 16:9 | webp |
| `software.character.hero` | Nhân vật đã duyệt của Software Company. | 512×512 | 1:1 | png |
| `software.icon.mark` | Biểu tượng phần mềm. | 128×128 | 1:1 | png |
| `detective.background.play` | Nền thám tử cách điệu trong lớp học cho Thám tử học đường. | 1920×1080 | 16:9 | webp |
| `detective.background.explain` | Nền tĩnh khi giải thích Thám tử học đường. | 1920×1080 | 16:9 | webp |
| `detective.character.hero` | Nhân vật đã duyệt của Thám tử học đường. | 512×512 | 1:1 | png |
| `detective.icon.mark` | Biểu tượng thám tử. | 128×128 | 1:1 | png |
| `logic.background.play` | Nền logic cách điệu trong lớp học cho Logic Factory. | 1920×1080 | 16:9 | webp |
| `logic.background.explain` | Nền tĩnh khi giải thích Logic Factory. | 1920×1080 | 16:9 | webp |
| `logic.character.hero` | Nhân vật đã duyệt của Logic Factory. | 512×512 | 1:1 | png |
| `logic.icon.mark` | Biểu tượng logic. | 128×128 | 1:1 | png |
| `graph.background.play` | Nền đồ thị cách điệu trong lớp học cho Kết nối kiến thức. | 1920×1080 | 16:9 | webp |
| `graph.background.explain` | Nền tĩnh khi giải thích Kết nối kiến thức. | 1920×1080 | 16:9 | webp |
| `graph.character.hero` | Nhân vật đã duyệt của Kết nối kiến thức. | 512×512 | 1:1 | png |
| `graph.icon.mark` | Biểu tượng đồ thị. | 128×128 | 1:1 | png |
| `roleplay.background.play` | Nền nhập vai cách điệu trong lớp học cho AI Roleplay. | 1920×1080 | 16:9 | webp |
| `roleplay.background.explain` | Nền tĩnh khi giải thích AI Roleplay. | 1920×1080 | 16:9 | webp |
| `roleplay.character.hero` | Nhân vật đã duyệt của AI Roleplay. | 512×512 | 1:1 | png |
| `roleplay.icon.mark` | Biểu tượng nhập vai. | 128×128 | 1:1 | png |
| `inventor.background.play` | Nền phát minh cách điệu trong lớp học cho Nhà phát minh. | 1920×1080 | 16:9 | webp |
| `inventor.background.explain` | Nền tĩnh khi giải thích Nhà phát minh. | 1920×1080 | 16:9 | webp |
| `inventor.character.hero` | Nhân vật đã duyệt của Nhà phát minh. | 512×512 | 1:1 | png |
| `inventor.icon.mark` | Biểu tượng phát minh. | 128×128 | 1:1 | png |
| `tv.background.play` | Nền truyền hình cách điệu trong lớp học cho Chương trình truyền hình. | 1920×1080 | 16:9 | webp |
| `tv.background.explain` | Nền tĩnh khi giải thích Chương trình truyền hình. | 1920×1080 | 16:9 | webp |
| `tv.character.hero` | Nhân vật đã duyệt của Chương trình truyền hình. | 512×512 | 1:1 | png |
| `tv.icon.mark` | Biểu tượng truyền hình. | 128×128 | 1:1 | png |
| `citizen.background.play` | Nền công dân cách điệu trong lớp học cho Thành phố công dân. | 1920×1080 | 16:9 | webp |
| `citizen.background.explain` | Nền tĩnh khi giải thích Thành phố công dân. | 1920×1080 | 16:9 | webp |
| `citizen.character.hero` | Nhân vật đã duyệt của Thành phố công dân. | 512×512 | 1:1 | png |
| `citizen.icon.mark` | Biểu tượng công dân. | 128×128 | 1:1 | png |
