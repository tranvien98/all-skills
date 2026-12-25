---
name: evidence-plans
description: Gợi ý và chốt danh sách case cần bằng chứng cho thay đổi FE, ghi vào plan.md để /evidence-screenshot và /evidence-video dùng lại. Chưa chụp, chưa quay.
argument-hint: "[các trường hợp muốn có bằng chứng]"
disable-model-invocation: true
---

Đọc `~/.claude/skills/evidence-fe/SKILL.md` và chỉ làm bước evidence-plans, không hỏi loại evidence. User chốt plan xong thì dừng: báo đường dẫn `plan.md`, số case, và hai lệnh chạy tiếp là `/evidence-screenshot`, `/evidence-video`.

Các trường hợp user muốn có bằng chứng (trống thì gợi ý từ diff): $ARGUMENTS
