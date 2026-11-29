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
    const email = String(fields.get("email") ?? "").trim()
    setSaving(true)
    setMessage("")
    try {
      const response = await fetch(`${saturdayApiBaseUrl}/member-invitations`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      })
      const result = await response.json()
      if (!response.ok || result !== email) {
        setMessage(result?.detail || "未能确认邀请已发送，请重试。")
        return
      }
      setMessage(`邀请邮件已发送至 ${email}。`)
      form.reset()
    }
    catch {
      setMessage("未收到发送结果，可重新发送邀请。")
    }
    finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Button onPress={openForm}>邀请维修成员</Button>
      <Modal isOpen={open} onClose={() => !saving && setOpen(false)} isDismissable={!saving}>
        <ModalContent>
          <form onSubmit={submit}>
            <ModalHeader>邀请维修成员</ModalHeader>
            <ModalBody>
              <Input label="受邀人邮箱" name="email" type="email" isRequired />
              {message && <p role="status">{message}</p>}
            </ModalBody>
            <ModalFooter>
              <Button variant="light" isDisabled={saving} onPress={() => setOpen(false)}>关闭</Button>
              <Button color="primary" type="submit" isLoading={saving}>发送邀请邮件</Button>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>
    </>
  )
}
