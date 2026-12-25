# all-skills

Tổng hợp các skill cho AI, viết theo chuẩn `SKILL.md` của [Claude Code](https://code.claude.com/docs/en/skills).

Bộ hiện có giúp đi từ "code giao diện xong" tới "PR có bằng chứng, người review đọc là hiểu":

```mermaid
flowchart LR
  A[Code xong] --> B{Có đổi giao diện?}
  B -- Có --> P["/evidence-plans<br/>chốt danh sách"]
  P --> C["/evidence-screenshot<br/>hoặc /evidence-video"]
  C --> D[Bạn soát ảnh, video]
  D --> E["/pr-with-artifacts"]
  B -- Không --> E
  E --> F[PR có ảnh, video<br/>và hướng dẫn trong tab Artifacts]
```

## Danh sách skill

| Skill | Gọi bằng | Làm gì |
|---|---|---|
| [pr-with-artifacts](skills/pr-with-artifacts/SKILL.md) | `/pr-with-artifacts` | Push nhánh, tạo hoặc cập nhật PR có ảnh, video ngay trong mô tả, kèm tài liệu hướng dẫn trong tab Artifacts |
| [evidence-plans](skills/evidence-plans/SKILL.md) | `/evidence-plans` | Gợi ý các trường hợp cần bằng chứng để bạn chọn, chốt vào `plan.md`. Chưa chụp, chưa quay |
| [evidence-screenshot](skills/evidence-screenshot/SKILL.md) | `/evidence-screenshot` | Chụp ảnh từng trường hợp, khoanh vùng đánh số, gom vào một file HTML |
| [evidence-video](skills/evidence-video/SKILL.md) | `/evidence-video` | Quay video thao tác, mỗi trường hợp một file mp4 có phụ đề và con trỏ chuột |
| [evidence-fe](skills/evidence-fe/SKILL.md) | Không gọi trực tiếp | Quy trình và script dùng chung cho ba lệnh evidence. Claude cũng tự dùng khi bạn nói "tạo evidence" |

`evidence-plans`, `evidence-screenshot` và `evidence-video` chỉ là lệnh gọi tắt, **phải cài cùng `evidence-fe`**. `pr-with-artifacts` dùng độc lập được.

## Yêu cầu

| Công cụ | Dùng cho | Ghi chú |
|---|---|---|
| Claude Code | Tất cả | |
| git | Tất cả | Kho cần có remote `origin` |
| [GitHub CLI](https://cli.github.com) từ 2.99.0 | `pr-with-artifacts` | Đã chạy `gh auth login`. Bản cũ hơn không có cờ `--attach` |
| Tiện ích [gh-pr-artifact](https://github.com/github/gh-pr-artifact) của GitHub | `pr-with-artifacts` | `gh extension install github/gh-pr-artifact`. Đăng tài liệu vào tab Artifacts của PR |
| Python 3 | `pr-with-artifacts` | Đổi tên file ảnh, video sang không dấu |
| Node.js từ 20 | evidence | |
| Google Chrome | evidence | Script điều khiển Chrome cài sẵn trên máy, không tải trình duyệt riêng |
| ffmpeg | `evidence-video`, và `pr-with-artifacts` khi có video | |

Bộ skill được viết và dùng trên macOS. Trên Linux, riêng việc đổi ảnh HEIC, AVIF, TIFF, BMP sang PNG sẽ không chạy vì dùng lệnh `sips` của macOS.

Cài nhanh các công cụ trên macOS:

```bash
brew install gh node ffmpeg
```

## Cài đặt

Skill phải nằm ở `~/.claude/skills/`, vì các file `SKILL.md` gọi script theo đường dẫn này.

**1. Tải repo về:**

```bash
git clone https://github.com/tranvien98/all-skills.git ~/all-skills
```

**2. Tạo liên kết cho từng skill** (skill nào đã có sẵn thì bỏ qua, không ghi đè):

```bash
mkdir -p ~/.claude/skills
for dir in ~/all-skills/skills/*/; do
  name=$(basename "$dir")
  if [ -e ~/.claude/skills/"$name" ]; then
    echo "bỏ qua $name: đã có"
  else
    ln -s "${dir%/}" ~/.claude/skills/"$name" && echo "đã cài $name"
  fi
done
```

**3. Cài thư viện cho nhóm evidence:**

```bash
npm install --prefix ~/.claude/skills/evidence-fe/scripts
```

**4. Kiểm tra:** mở phiên Claude Code mới, gõ `/`, thấy `pr-with-artifacts`, `evidence-plans`, `evidence-screenshot` và `evidence-video` là được.

Cập nhật về sau: `git -C ~/all-skills pull`, rồi chạy lại bước 2 để cài skill mới thêm. Gỡ một skill: xóa liên kết của nó, ví dụ `rm ~/.claude/skills/evidence-video`.

## Cách dùng

### 1. Tạo bằng chứng cho thay đổi giao diện

Mở Claude Code trong kho FE, ở nhánh vừa sửa:

```text
/evidence-plans tab Lịch sử ở chi tiết đơn hàng, và trạng thái rỗng
/evidence-screenshot
/evidence-video
```

Chốt plan một lần bằng `/evidence-plans`, rồi chụp ảnh, quay video hoặc cả hai từ cùng plan đó. Gọi thẳng `/evidence-screenshot` hay `/evidence-video` cũng được: chưa có plan thì lệnh tự chạy bước chốt trước.

Bỏ trống phần mô tả thì Claude tự gợi ý trường hợp từ diff. Các bước sẽ diễn ra:

1. **Chốt danh sách (evidence-plans).** Claude đưa các trường hợp để bạn chọn, ghi vào `plan.md`. Bạn chưa chốt thì chưa chụp.
2. **Chuẩn bị app.** Kiểm tra app đang chạy đúng code của nhánh. Cần đăng nhập thì Chrome mở ra, bạn tự đăng nhập rồi đóng cửa sổ.
3. **Chụp hoặc quay.** Vùng khoanh đỏ cũng là phép kiểm: không thấy vùng đó trên màn hình thì trường hợp bị báo lỗi.
4. **Soát và giao.** Claude mở xem lại từng ảnh, từng video rồi đưa bạn file HTML.

Kết quả nằm trong `.scratch/evidence/<nhánh>/` của thư mục làm việc và không bị commit:

```text
plan.md                     danh sách trường hợp đã chốt
cases.mjs                   kịch bản thao tác
evidence-screenshot.html    báo cáo ảnh, mở được ở bất cứ đâu
evidence-video.html         báo cáo video
shots/  videos/             file rời để đưa vào PR
fail/                       màn hình lúc trường hợp bị lỗi
```

Chạy lại một trường hợp mà không cần làm lại từ đầu:

```bash
node ~/.claude/skills/evidence-fe/scripts/capture.mjs .scratch/evidence/<nhánh> --mode screenshot --case <id>
```

### 2. Mở PR

```text
/pr-with-artifacts
/pr-with-artifacts develop draft
/pr-with-artifacts main .scratch/evidence/<nhánh>/shots/tab-lich-su-1.png
```

Tham số đều tùy chọn: nhánh đích, `draft`, đường dẫn ảnh hoặc video, ghi chú thêm. Không nêu nhánh đích thì Claude đoán từ các PR đã merge. Nhánh đã có PR mở thì cập nhật PR đó.

Bạn nhận được:

- **Mô tả PR** tiếng Anh: tóm tắt, ảnh và video chạy ngay tại chỗ, kết quả test, mức rủi ro khi merge.
- **Trang hướng dẫn HTML** tiếng Việt trong tab **Artifacts** của PR, video nằm ở một tài liệu riêng cạnh đó: trước và sau, cách dùng, cách tự kiểm tra, việc cần làm khi deploy.

> [!IMPORTANT]
> Tab Artifacts đang là bản thử của GitHub, bật theo từng tài khoản. Người review không thấy tab thì vào ảnh đại diện → **Feature preview** → **Pull Request Artifacts** → **Enable**. Không dùng được tab này thì skill đăng hướng dẫn thành artifact trên claude.ai, khi đó bạn phải bấm **Share** thì người khác mới xem được.

Gõ lệnh này nghĩa là bạn đồng ý push nhánh hiện tại và mở PR. Skill không tự commit phần còn dở, không force push và không merge. Kho không ở GitHub (GitLab, Forgejo...) thì skill push nhánh rồi đưa bạn nội dung và file để tự tạo PR.

## Bảo mật

- Phiên đăng nhập lưu ở `~/.cache/evidence-fe/`, chỉ tài khoản của bạn trên máy đọc được. Coi file này như mật khẩu, xóa thư mục khi không dùng nữa.
- Khai báo CSS selector trong `hide` của `cases.mjs` để che email, tên khách hàng, khóa trong ảnh và video.
- Xem kỹ ảnh và video trước khi mở PR. File đã đính kèm lên GitHub nên coi như không rút lại được.
- Trường hợp có tạo, sửa hay xóa dữ liệu được ghi rõ trong `plan.md` để bạn duyệt trước.

## Lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| `gh=old` | `brew upgrade gh` |
| `gh=noauth` | `gh auth login` |
| `pr_artifact=missing` | `gh extension install github/gh-pr-artifact` |
| `Cannot find package 'playwright-core'` | Chạy lại bước 3 phần cài đặt |
| `NO_SESSION` hoặc `LOGGED_OUT` | Chưa đăng nhập hoặc phiên hết hạn. Bảo Claude mở lại cửa sổ đăng nhập |
| `FAIL <id> ... khong thay vung ...` | Xem ảnh trong `fail/`: kịch bản tìm sai chỗ, hoặc giao diện lỗi thật |
| `TOO_BIG` | File trên 10 MB. Tách trường hợp hoặc cắt ngắn video |

## Cấu trúc repo

```text
skills/
├── pr-with-artifacts/
│   ├── SKILL.md
│   └── scripts/
│       ├── preflight.sh    kiểm tra kho, nhánh, gh, PR đang mở
│       ├── media.sh        đổi tên, đổi định dạng, nén ảnh và video
│       └── publish-guide.sh đăng hướng dẫn vào tab Artifacts của PR
├── evidence-fe/
│   ├── SKILL.md
│   └── scripts/
│       ├── login.mjs       lưu và kiểm tra phiên đăng nhập
│       ├── capture.mjs     chạy kịch bản, chụp ảnh hoặc quay video
│       ├── report.mjs      xuất báo cáo HTML
│       └── lib.mjs         hàm dùng chung
├── evidence-plans/SKILL.md
├── evidence-screenshot/SKILL.md
└── evidence-video/SKILL.md
```

Thêm skill mới: tạo `skills/<tên>/SKILL.md` có `name` và `description` ở phần đầu file, rồi thêm một dòng vào bảng [Danh sách skill](#danh-sách-skill).

## Giấy phép

[MIT](LICENSE)
