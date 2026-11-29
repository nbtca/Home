import { useState, type FormEvent } from "react"
import { Button, Input, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from "@heroui/react"
import { saturdayApiBaseUrl } from "../../utils/client"

export default function ProvisionMember({ token }: { token: string }) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")

  function openForm() {
    setMessage("")
    setOpen(true)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const value = (key: string) => String(fields.get(key) ?? "").trim()
    const memberId = value("memberId")
    setSaving(true)
    setMessage("")
    try {
      const response = await fetch(`${saturdayApiBaseUrl}/members/${encodeURIComponent(memberId)}/provision`, {
        method: "PUT",
        headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          logtoId: value("logtoId"),
          email: value("email"),
          name: value("name"),
          section: value("section"),
        }),
      })
      const result = await response.json()
      if (!response.ok || result !== memberId) {
        setMessage(result?.detail || "未能确认开通结果，请核对资料后重试。")
        return
      }
      setMessage(`已开通学号 ${memberId} 的维修成员权限。`)
      form.reset()
    }
    catch {
      setMessage("未收到有效的开通结果，可使用相同资料重试。")
    }
    finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Button onPress={openForm}>开通维修成员</Button>
      <Modal isOpen={open} onClose={() => !saving && setOpen(false)} isDismissable={!saving}>
        <ModalContent>
          <form onSubmit={submit}>
            <ModalHeader>开通维修成员</ModalHeader>
            <ModalBody>
              <Input label="Logto 用户 ID" name="logtoId" isRequired pattern="[A-Za-z0-9_\-]{1,50}" />
              <Input label="账号主邮箱" name="email" type="email" isRequired />
              <Input label="学号" name="memberId" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} isRequired />
              <Input label="姓名" name="name" maxLength={20} isRequired />
              <Input label="专业班级" name="section" maxLength={20} isRequired />
              {message && <p role="status">{message}</p>}
            </ModalBody>
            <ModalFooter>
              <Button variant="light" isDisabled={saving} onPress={() => setOpen(false)}>关闭</Button>
              <Button color="primary" type="submit" isLoading={saving}>确认开通</Button>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>
    </>
  )
}
