---
name: evidence-fe
description: Tạo bằng chứng (evidence) cho thay đổi giao diện trước khi mở PR - chốt danh sách case với user rồi chụp ảnh khoanh vùng vào một trang HTML, hoặc quay video thao tác. Dùng khi user nói "tạo evidence", "bằng chứng FE", "chụp ảnh / quay video cho PR", hoặc khi /evidence-plans, /evidence-screenshot, /evidence-video gọi tới.
user-invocable: false
---

# Evidence cho thay đổi FE

Evidence là ảnh hoặc video chụp từ **app đang chạy đúng code của nhánh này**, mỗi cái chứng minh một câu cụ thể. User xem evidence để tự kiểm tra, rồi mới đưa vào PR.

Có hai loại, chạy từ cùng một file kịch bản:

| Loại | Lệnh | Kết quả |
|---|---|---|
| `screenshot` | `/evidence-screenshot` | `evidence-screenshot.html` (ảnh nhúng sẵn, khoanh vùng đánh số) và `shots/*.png` |
| `video` | `/evidence-video` | `videos/*.mp4`, mỗi case một file có phụ đề và con trỏ, và `evidence-video.html` để xem tất cả |

`/evidence-plans` chỉ chạy bước 1 rồi dừng; hai lệnh trên dùng lại `plan.md` đã chốt.

User gọi bằng lời mà chưa rõ loại thì hỏi loại nào ngay trong câu hỏi đầu của bước evidence-plans.

`$SK` = `~/.claude/skills/evidence-fe/scripts`.
`$EV` = `<thư mục làm việc của phiên>/.scratch/evidence/<nhánh FE, thay / bằng ->`, để user mở được ngay trong app. `.scratch` chưa được git bỏ qua (`git check-ignore -q .scratch`) thì thêm dòng `.scratch/` vào file mà `git rev-parse --git-path info/exclude` in ra; file này chỉ có tác dụng trên máy user.

## 1. evidence-plans

Đầu ra là `$EV/plan.md` mà user đã chốt. Chưa chốt thì chưa chụp.

**Đã có `$EV/plan.md`:** hỏi user dùng lại, sửa thêm hay lập lại. Dùng lại thì sang bước 2. Lệnh có nêu case chưa nằm trong plan thì thêm vào và chốt lại.

**Tìm case:**

1. Đọc thay đổi của kho FE: `git status --short`, `git diff HEAD`, và `git log` / `git diff` so với nhánh gốc.
2. Case user nêu trong lệnh vào plan trước, giữ đúng ý user.
3. Gợi ý thêm case từ diff. Mỗi file giao diện trong diff phải thuộc ít nhất một case, hoặc nằm ở mục "Không cần evidence" kèm lý do. Ngoài luồng chính, xét: trạng thái rỗng, trạng thái lỗi, tài khoản không có quyền, bản tiếng Anh, thứ đã bị gỡ khỏi màn hình.

Không thấy thay đổi FE nào và user cũng chưa nêu case thì hỏi user muốn chứng minh điều gì.

**Cho user chọn** bằng `AskUserQuestion`, `multiSelect: true`. Mỗi màn hình một câu hỏi, tối đa 4 lựa chọn một câu và 4 câu một lần; case đáng xem nhất đứng đầu. Nhãn là tên case; mô tả nói evidence sẽ cho thấy điều gì. Case user đã nêu sẵn thì liệt kê trong câu hỏi, không bắt chọn lại.

**Ghi `$EV/plan.md`:**

```markdown
# Evidence: <tên thay đổi>

Kho FE: <đường dẫn>. App: <url>. Tài khoản: <tên>.

| # | id | Case | Cần thấy | Màn / đường dẫn | File đổi | Ghi dữ liệu |
|---|---|---|---|---|---|---|
| 1 | tab-lich-su | ... | <một câu kiểm được bằng mắt> | /orders/... | ... | Không |

## Không cần evidence
- <file>: <lý do>
```

Cột "Ghi dữ liệu" nói rõ case sẽ tạo, sửa hay xóa gì và trên máy chủ nào. Case ghi dữ liệu dùng bản ghi do chính nó tạo ra, tên bắt đầu bằng `EVIDENCE`.

**Chốt plan** bằng một câu `AskUserQuestion` nữa: `Chốt plan` (đặt toàn bộ bảng vào `preview`) hoặc `Sửa plan`. Có case ghi dữ liệu lên máy chủ không phải localhost thì nêu ngay trong câu hỏi. User sửa thì cập nhật file và hỏi lại.

Xong khi: user chọn chốt, và `plan.md` khớp với bản user đã xem.

## 2. Chuẩn bị app

- **App phải chạy code của nhánh này.** Cổng đã có người nghe thì đối chiếu thư mục chạy (`lsof -a -p <pid> -d cwd -Fn`) với kho FE. Backend local khởi động trước khi file API được sửa sẽ trả lỗi cho giao diện mới: so giờ khởi động (`ps -o lstart= -p <pid>`) với giờ sửa file, cũ hơn thì hỏi user trước khi khởi động lại.
- App chưa chạy thì bật dev server theo cách của phiên và của kho.
- **Phiên đăng nhập:**

  ```bash
  node $SK/login.mjs --check <url của một trang cần đăng nhập> [tên tài khoản]
  ```

  Ra `NO_SESSION` hoặc `LOGGED_OUT` thì chạy cùng lệnh, bỏ `--check`, ở chế độ nền: Chrome mở ra, user tự đăng nhập rồi đóng cửa sổ. Phiên lưu ở `~/.cache/evidence-fe/`, ngoài kho; coi file đó như mật khẩu, không đọc hay in ra. Case cần tài khoản khác (ví dụ người chỉ xem) thì đăng nhập thêm với một tên riêng và ghi `as: '<tên>'` trong case.
- `$SK/node_modules` không có (máy mới): hỏi user rồi chạy `npm install --prefix $SK`. Cần thêm Google Chrome và ffmpeg.

Xong khi: `--check` in `OK` cho mọi tài khoản trong plan.

## 3. Viết `$EV/cases.mjs`

Mỗi dòng trong plan là một case, cùng `id`, cùng câu "Cần thấy". Đọc component để lấy nhãn và vai trò thật, đừng đoán.

```js
export default {
  title: 'Evidence: <tên thay đổi>',
  repo: '/đường/dẫn/kho/FE',
  url: 'http://localhost:8080',
  hide: ['.user-email'],
  cases: [
    {
      id: 'tab-lich-su',
      title: 'Tab Lịch sử ở chi tiết đơn hàng',
      expect: 'Có tab Lịch sử, bấm vào thấy danh sách các lần đổi trạng thái.',
      files: ['OrderDetail/index.js'],
      open: '/orders/<id>',
      async run({ page, step }) {
        await step('Bấm tab Lịch sử', () => page.getByText('Lịch sử', { exact: true }).click(), [
          { at: page.getByText('Đã giao hàng'), note: 'Trạng thái mới nhất nằm trên cùng' },
        ]);
      },
    },
  ],
};
```

- `open`: trang mở sẵn trước khi chụp hoặc quay, nên video không có đoạn chờ tải.
- `step(chữ, hành động, vùng)`: một ảnh, hoặc một đoạn video có phụ đề. Hành động là `null` khi chỉ cần chụp. Script tự chờ API và hiệu ứng tải xong.
- `vùng`: chỗ khoanh đỏ kèm chú thích. **Đây cũng là phép kiểm**: không thấy vùng đó trên màn hình thì case báo lỗi. Bước cuối của mỗi case phải khoanh đúng thứ mà câu "Cần thấy" nói tới. Nhiều phần tử cùng khớp thì lấy cái đầu tiên, nên chọn locator đủ hẹp.
- `hide`: CSS selector của chỗ có email, tên khách hàng, khóa; bị phủ xám ở cả ảnh lẫn video.
- `click` và `fill` của Playwright dùng như thường; ở chế độ video chúng tự di chuột và gõ từng chữ.
- Tab hoặc cửa sổ mới mở ra không được ghi hình; mở thẳng địa chỉ đó bằng một case riêng.

## 4. Chạy

```bash
node $SK/capture.mjs "$EV" --mode <screenshot|video>
node $SK/capture.mjs "$EV" --mode <screenshot|video> --case <id>   # chạy lại một case
```

| Dòng in ra | Xử lý |
|---|---|
| `OK` | Sang bước 5 |
| `FAIL` | Mở ảnh trong `fail/`. Kịch bản sai (locator, thứ tự) thì sửa và chạy lại case đó. **Giao diện sai thật thì để nguyên và báo user**: đó là lỗi mà evidence tìm ra |
| `TOO_BIG` | Video trên 10 MB, GitHub có thể không nhận: tách case |
| `! 4xx/5xx ...`, `! JS: ...` | Lỗi API hoặc lỗi trang xảy ra lúc chụp, cũng hiện trong HTML. Xem có do thay đổi này gây ra không rồi nói rõ với user |

## 5. Soát từng evidence

Mở xem **mọi** ảnh. Với video thì xem khung hình trải đều từ đầu đến cuối:

```bash
ffmpeg -nostdin -v error -y -i "$EV/videos/<id>.mp4" -vf "fps=1,scale=900:-2,tile=2x4" -frames:v 1 <scratchpad>/<id>.png
```

Mỗi cái phải đạt đủ:

- Nhìn vào thấy đúng điều câu "Cần thấy" nói, khoanh đúng chỗ.
- Không có thông báo lỗi, vòng tải hay ảnh vỡ mà báo cáo không nhắc tới.
- Không có mật khẩu, khóa, token, email cá nhân, dữ liệu khách hàng. Có thì thêm vào `hide` và chạy lại, vì ảnh đã lên PR thì coi như không rút lại được.

Xong khi: mỗi case trong plan hoặc đã đạt cả ba ý, hoặc nằm trong danh sách lỗi báo cho user.

## 6. Giao cho user

Mở file HTML cho user xem trong app (`SendUserFile` với `display: "render"` nếu có), rồi báo:

- Đường dẫn file HTML và thư mục `shots/` hoặc `videos/`.
- Số case đạt trên tổng số; case nào không đạt và vì sao; lỗi API hay lỗi trang ghi nhận được.
- Dữ liệu thử đã tạo ra còn nằm ở đâu.
- Muốn đưa vào PR: `/pr-with-artifacts` kèm đường dẫn các file ảnh hoặc video. Skill này dừng ở việc tạo file, không commit và không đăng lên đâu.
