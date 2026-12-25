---
name: pr-with-artifacts
description: Tạo (hoặc cập nhật) pull request có ảnh, video ngay trong phần mô tả, kèm tài liệu hướng dẫn trong tab Artifacts của PR.
argument-hint: "[nhánh đích] [draft] [đường dẫn ảnh/video...] [ghi chú]"
disable-model-invocation: true
---

# PR kèm artifact

Kết quả gồm hai phần, mỗi phần một việc:

- **Mô tả PR** (Markdown): người review đọc trong một phút, thấy ảnh và video chạy ngay tại chỗ.
- **Tab Artifacts của PR**: tài liệu hướng dẫn dạng trang HTML để đọc kỹ, làm theo từng bước; có video thì thêm một tài liệu video riêng. Mô tả PR chỉ chứa link tới các tài liệu này.

User gõ lệnh này là đã đồng ý push **nhánh tính năng hiện tại**, mở PR và đăng tài liệu vào tab Artifacts của PR đó. Chưa đồng ý: commit thay đổi còn dở, push thẳng nhánh dùng chung, force push, merge.

`$SK` = `~/.claude/skills/pr-with-artifacts/scripts`. `$W` = một thư mục mới trong scratchpad của phiên; mọi file tạm nằm ở đó, không ghi vào repo.

## 1. Kiểm tra trước

```bash
$SK/preflight.sh
```

| Dòng in ra | Xử lý |
|---|---|
| `error=...` | Dừng, báo user: không phải kho git, hoặc chưa có remote `origin` |
| `gh=old` | Dừng, đưa user lệnh `brew upgrade gh`. Cờ `--attach` chỉ có từ gh 2.99.0 |
| `gh=noauth` | Dừng, bảo user tự chạy `gh auth login` |
| `pr_artifact=missing` | Hỏi user cho cài tiện ích của GitHub: `gh extension install github/gh-pr-artifact`. User không muốn cài thì theo mục [Không dùng được tab Artifacts](#không-dùng-được-tab-artifacts) |
| `host` khác `github.com` | Theo mục [Repo không ở GitHub](#repo-không-ở-github) |
| `shared_branch=yes` | Đang ở nhánh mặc định hoặc nhánh deploy: hỏi user tạo nhánh mới hay đúng là muốn PR từ nhánh này |
| `dirty` lớn hơn 0 | Liệt kê file, hỏi user: commit phần nào trước, hay để ngoài PR. Commit theo skill `commit` |
| `pr=<số>` | Nhánh đã có PR mở: đi đường **cập nhật** ở bước 5, 6 và 7, không tạo PR mới |
| `base_guess` | Nhánh đích, đoán từ các PR đã merge. Tham số của user thắng. Nhiều nhánh số lượng gần nhau thì hỏi |

Xong khi: biết chắc repo, nhánh nguồn, nhánh đích, tạo mới hay cập nhật.

## 2. Đọc toàn bộ thay đổi

`git fetch origin <đích>` rồi đọc `git log` và `git diff origin/<đích>...HEAD`. Diff lớn thì đọc theo từng nhóm file.

Xong khi: mỗi file trong `git diff --stat` đã xếp được vào một ý của mô tả PR, hoặc được ghi là thay đổi phụ. Thấy commit không liên quan lọt vào nhánh thì báo user trước khi đi tiếp.

## 3. Ảnh và video

Lấy theo thứ tự: file user đưa trong lệnh hoặc trong phiên, ảnh đã chụp khi kiểm tra ở phiên này, ảnh nằm trong chính diff. Không có mà thay đổi nhìn thấy được trên giao diện thì chụp bằng trình duyệt của phiên nếu app chạy được. Quay video chỉ khi ảnh tĩnh không diễn tả được thao tác. Thay đổi không có giao diện thì bỏ qua bước này, bằng chứng là kết quả test hoặc output lệnh.

```bash
$SK/media.sh "$W" <file>...
```

Script chép vào `$W/media/`, đổi tên không dấu, đổi định dạng GitHub không nhận, nén video về H.264. Dòng nào không bắt đầu bằng `OK` thì xử lý trước khi đi tiếp: `TOO_BIG` (trên 10 MB, mức an toàn cho mọi gói GitHub) thì cắt ngắn hoặc giảm cỡ, còn lại thì báo user.

**Mở xem từng ảnh, và vài khung hình của mỗi video, trước khi dùng.** Có mật khẩu, khóa, token, dữ liệu khách hàng, email cá nhân thì chụp lại hoặc che bằng khối đặc. Tài liệu của gh không nêu cách xóa file đã đính kèm, nên coi như đẩy lên là không rút lại được.

Xong khi: mỗi file trong `$W/media/` đã được xem và có một câu chú thích nói nó chứng minh điều gì.

## 4. Tài liệu hướng dẫn

Viết `$W/guide.html`, tiếng Việt, cho người chưa đọc code. User đưa sẵn file hướng dẫn thì giữ đúng nội dung đó, chỉ dựng lại thành trang HTML.

Nội dung, bỏ mục nào không có gì để nói:

1. Thay đổi này làm được gì, trước và sau khác nhau ra sao.
2. Cách dùng: từng bước, mỗi bước một ảnh ở nơi có giao diện.
3. Cách tự kiểm tra: lệnh hoặc thao tác, kết quả đúng trông thế nào.
4. Khi deploy cần làm gì: biến môi trường, migration, thứ tự deploy.
5. Giới hạn và phần chưa kiểm tra.

PR có API để FE ghép thì hai mục đầu là: danh sách API sẽ dùng, rồi các màn cần ghép. Ảnh khoanh vùng đánh số, dưới mỗi ảnh ghi vùng nào dùng API nào, trường nào. Không kèm code FE.

GitHub hiện trang HTML trong khung cách ly, nên trang phải là **một file tự chứa**:

- Ảnh nhúng dạng `data:`, chuyển sang WebP cho nhẹ. Ảnh, font, CSS lấy từ ngoài đều bị chặn; dùng font hệ thống.
- `<script>` không chạy. Mục lục chuyển mục bằng `<input type="radio">` với `<label>` và CSS `:checked`, phần thu gọn bằng `<details>`.
- Có màu cho cả nền sáng và nền tối (`color-scheme: light dark`), đọc được ở khung hẹp.
- Hướng dẫn dài thì chia mục, có mục lục bên cạnh và nút Trước / Tiếp theo.

Soát trang bằng trình duyệt của phiên, phục vụ kèm header `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox` để giống GitHub.

**Có video** thì viết thêm `$W/video.md`, vì trang HTML không đính kèm video được. Mỗi video một mình một đoạn, `![](./media/create-flow.mp4)`, phần chú thích để trống, câu giải thích ở đoạn ngay trên. Tối đa 50 file.

Mọi con số, tên API, tên trường phải lấy từ diff hoặc output thật.

Xong khi: đã mở từng mục của trang ở khung rộng và khung hẹp, ảnh hiện đủ, không tràn ngang.

## 5. Mô tả PR

Viết `$W/body.md`. Tiêu đề và mô tả bằng tiếng Anh, tiêu đề theo kiểu commit của repo. Repo có mẫu PR riêng thì theo mẫu đó và chèn thêm ảnh. Link hướng dẫn thêm sau, ở bước 7, vì tài liệu chỉ đăng được khi PR đã có số.

```markdown
## Summary

<vài câu hoặc một sơ đồ / diff nhỏ: thay đổi gì, vì sao>

## Evidence

<một câu nói ảnh dưới chứng minh gì>

![<chú thích>](./media/list-after.png)

![](./media/create-flow.mp4)

- Tests: <lệnh, số pass / fail>
- Not tested: <phần chưa kiểm tra>

## Merge Danger

**Door:** <one-way | two-way>. <vì sao>
**Blast Radius:** <phần bị ảnh hưởng, thứ tự deploy>
```

- Ảnh và video viết bằng đường dẫn `./media/...`; gh tự thay bằng link đã tải lên.
- Video phải đứng **một mình một đoạn** và để trống phần chú thích, nếu không nó thành link thay vì trình phát.
- Trước và sau thì đặt hai ảnh cạnh nhau trong một bảng.

**Cập nhật PR đã có:** lấy mô tả hiện tại làm gốc bằng `gh pr view <số> --json body --jq .body > "$W/body.md"`, chỉ sửa phần đổi. Giữ nguyên link ảnh đã tải lên và những gì người khác viết thêm.

## 6. Push và mở PR

```bash
git push -u origin <nhánh>
cd "$W"
gh pr create -R <owner/repo> --base <đích> --head <nhánh> --title "..." --body-file body.md \
  --attach ./media/list-after.png --attach ./media/create-flow.mp4
```

Chạy từ `$W` để chuỗi trong `--attach` trùng khít chuỗi trong `body.md`. Mỗi file trong mô tả có đúng một `--attach`, tối đa 50 file. Có tham số `draft` thì thêm `--draft`. Cập nhật thì dùng `gh pr edit <số> -R <owner/repo> --body-file body.md`, chỉ `--attach` file mới.

**Lệnh thoát mã khác 0 mà vẫn in URL nghĩa là PR đã được tạo, chỉ vài file tải lỗi.** Đi tiếp bằng đường cập nhật với đúng những file lỗi; gọi `gh pr create` lần nữa là sai.

## 7. Đăng hướng dẫn vào tab Artifacts

```bash
$SK/publish-guide.sh "$W" <owner/repo> <số> "<tên tính năng> - hướng dẫn" guide.html
$SK/publish-guide.sh "$W" <owner/repo> <số> "<tên tính năng> - video" video.md
```

Script tự đính kèm mọi file có trong tài liệu `.md`, đăng, rồi in `url=` và `local_links_left=`. `error=blocked_by_github` là trang HTML còn thứ GitHub chặn: sửa trang theo bước 4.

- **Tên tài liệu** chỉ dùng chữ, số, dấu cách, `.`, `-`, `_`, không dùng dấu hai chấm hay ngoặc, không đặt tên toàn số.
- **Cùng tên thì thành bản mới** của tài liệu cũ, link giữ nguyên. PR đã có tài liệu thì xem tên bằng `gh pr-artifact list <số> -R <owner/repo> --commit all` rồi dùng lại đúng tên đó. Loại (HTML hay Markdown) không đổi được: muốn đổi thì đăng tên mới, rồi hỏi user trước khi xóa tài liệu cũ vì xóa là mất hẳn.
- Script đăng tài liệu **không gắn với commit** để nó không biến khỏi danh sách khi PR có commit mới.
- Lỗi vì tài khoản chưa được dùng thử tính năng: theo mục [Không dùng được tab Artifacts](#không-dùng-được-tab-artifacts).

Có `url` thì thêm dòng này vào cuối phần Summary của mô tả, theo đường cập nhật ở bước 5 và 6 để giữ link ảnh đã tải lên:

```markdown
**Guide:** [<tên tài liệu>](<url>). **Videos:** [<tên tài liệu>](<url>).
```

Xong khi: mỗi lần chạy đều ra `local_links_left=0` và thoát mã 0.

## 8. Kiểm tra lại

```bash
gh pr view <số> -R <owner/repo> --json url,baseRefName,mergeable,body --jq '.url, .baseRefName, .mergeable, .body' | tee "$W/final.md"
grep -n '\./media/' "$W/final.md"
```

Xong khi: `grep` không ra dòng nào, nhánh đích đúng, link hướng dẫn có trong mô tả.

## 9. Báo user

- Link PR, nhánh đích, và link các tài liệu trong tab Artifacts. `mergeable` là `CONFLICTING` thì nói rõ file nào xung đột.
- **Tab Artifacts đang là bản thử, bật theo từng tài khoản.** Người review không thấy tab thì vào ảnh đại diện → Feature preview → Pull Request Artifacts → Enable.
- Số ảnh, video đã đính kèm; file nào bị bỏ và lý do.
- Phần chưa kiểm tra.

## Không dùng được tab Artifacts

Dùng khi không cài được tiện ích, tài khoản chưa được dùng thử, hoặc user yêu cầu trang web riêng. Đăng `$W/guide.html` thành artifact trên claude.ai, video để ở mô tả PR:

- Trước khi đăng, đọc hướng dẫn của công cụ artifact có trong phiên (`guide` topic `pages` của claude-artifacts, hoặc mô tả tool `Artifact` khi chạy ở terminal).
- Mô tả PR đã có link artifact claude.ai thì đăng đè lên đúng artifact đó.
- Báo user: **artifact mới chỉ mình user mở được** cho đến khi user mở trang và bấm Share.
- Phiên không có công cụ artifact: chép `guide.html` ra chỗ user mở được và nhờ user kéo thả vào ô bình luận của PR.

## Repo không ở GitHub

`gh` không dùng được với Forgejo, GitLab hay kho nội bộ. Làm bước 2 đến 5 như thường, push nhánh, rồi đưa user: link tạo PR mà `git push` in ra, nội dung `body.md`, `guide.html`, và thư mục `$W/media/` để kéo thả vào ô mô tả. Không tự tìm hay dùng token của kho đó.
