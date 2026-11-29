import { Prompt } from "@logto/browser"
import { makeLogtoClient } from "./auth"
import { saturdayApiBaseUrl } from "./client"

const form = document.querySelector<HTMLFormElement>("#invitation-form")!
const status = document.querySelector<HTMLElement>("#invitation-status")!
const login = document.querySelector<HTMLButtonElement>("#invitation-login")!
const success = document.querySelector<HTMLAnchorElement>("#invitation-success")!
const submit = form.querySelector<HTMLButtonElement>("button")!
const client = makeLogtoClient()
const invitation = new URLSearchParams(location.hash.slice(1)).get("invite") ?? ""

async function init() {
  if (!/^[a-f0-9]{64}$/.test(invitation)) {
    status.textContent = "请从维修队邀请邮件打开本页。"
    return
  }
  login.hidden = false
  if (!await client.isAuthenticated()) {
    status.textContent = "请使用收到邀请邮件的邮箱登录。"
    return
  }
  const user = await client.fetchUserInfo()
  status.textContent = "当前登录邮箱：" + (user.email ?? "未设置")
  form.hidden = false
  login.textContent = "切换登录账号"
}

login.addEventListener("click", async () => {
  try {
    await client.signIn({ redirectUri: import.meta.env.PUBLIC_LOGTO_CALLBACK_URL, postRedirectUri: location.href, prompt: Prompt.Login })
  }
  catch {
    status.textContent = "无法打开登录页，请重试。"
  }
})

form.addEventListener("submit", async (event) => {
  event.preventDefault()
  if (submit.disabled) return
  const fields = new FormData(form)
  const field = (name: string) => String(fields.get(name) ?? "").trim()
  const memberId = field("memberId")
  submit.disabled = true
  try {
    const token = await client.getAccessToken()
    const response = await fetch(saturdayApiBaseUrl + "/member-invitations/accept/" + encodeURIComponent(memberId), {
      method: "PUT",
      headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ invitation, name: field("name"), section: field("section") }),
    })
    const result = await response.json()
    if (!response.ok || result !== memberId) {
      status.textContent = result?.detail || "未能确认开通结果，请重试。"
      return
    }
    history.replaceState(null, "", location.pathname)
    form.hidden = true
    login.hidden = true
    status.textContent = "已开通维修成员权限。"
    success.hidden = false
  }
  catch {
    status.textContent = "未收到有效开通结果，请使用相同资料重试。"
  }
  finally {
    submit.disabled = false
  }
})

init().catch(() => {
  status.textContent = "无法读取登录信息，请重新登录。"
})
