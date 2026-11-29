import {
  Autocomplete,
  AutocompleteItem,
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
  User,
  Pagination,
  Spinner,
  Popover,
  PopoverTrigger,
  PopoverContent,
  Button,
  CheckboxGroup,
  Checkbox,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  useDisclosure,
  Chip,
} from "@heroui/react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useAsyncList } from "@react-stately/data"
import type { components } from "../../types/saturday"
import { saturdayClient } from "../../utils/client"
import EventDetail, { EventStatusChip, type EventDetailRef } from "./EventDetail"
import dayjs from "dayjs"
import { EventStatus, UserEventStatus, type RepairEvent } from "../../types/event"
import { makeLogtoClient } from "../../utils/auth"
import type { PublicMember } from "../../store/member"
import type { UserInfoResponse } from "@logto/browser"
import { getAvailableEventActions, type EventAction, type IdentityContext } from "./EventAction"
import { ExportExcelModal } from "./ExportEventDialog"
import ProvisionMember from "./ProvisionMember"
import NotificationPreferences from "./NotificationPreferences"

type PublicEvent = components["schemas"]["PublicEvent"]

export const EyeIcon = (props) => {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      focusable="false"
      height="1em"
      role="presentation"
      viewBox="0 0 20 20"
      width="1em"
      {...props}
    >
      <path
        d="M12.9833 10C12.9833 11.65 11.65 12.9833 10 12.9833C8.35 12.9833 7.01666 11.65 7.01666 10C7.01666 8.35 8.35 7.01666 10 7.01666C11.65 7.01666 12.9833 8.35 12.9833 10Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
      />
      <path
        d="M9.99999 16.8916C12.9417 16.8916 15.6833 15.1583 17.5917 12.1583C18.3417 10.9833 18.3417 9.00831 17.5917 7.83331C15.6833 4.83331 12.9417 3.09998 9.99999 3.09998C7.05833 3.09998 4.31666 4.83331 2.40833 7.83331C1.65833 9.00831 1.65833 10.9833 2.40833 12.1583C4.31666 15.1583 7.05833 16.8916 9.99999 16.8916Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
      />
    </svg>
  )
}

function CheckboxPopover(props: {
  value: string[]
  onValueChange: (value: string[]) => void
}) {
  return (
    <Popover placement="bottom">
      <PopoverTrigger>
        <Button size="sm" isIconOnly variant="bordered">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-6">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 12.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 18.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z" />
          </svg>
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <div className="p-2">
          <CheckboxGroup
            value={props.value}
            onValueChange={props.onValueChange}
            orientation="vertical"
          >
            {
              UserEventStatus.map((status) => {
                return (
                  <Checkbox key={status.status} value={status.status}>
                    <EventStatusChip size="sm" status={status.status} />
                  </Checkbox>
                )
              })
            }
          </CheckboxGroup>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function MemberFilter(props: {
  members: PublicMember[]
  value: string
  onValueChange: (value: string) => void
}) {
  const selected = props.members.find(m => m.memberId === props.value)
  return (
    <Popover placement="bottom">
      <PopoverTrigger>
        <Button size="sm" variant={props.value ? "flat" : "bordered"} color={props.value ? "primary" : "default"}>
          {props.value ? (selected?.alias || props.value) : "全部"}
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <div className="p-2 flex flex-col gap-2">
          <Autocomplete
            size="sm"
            aria-label="处理人"
            placeholder="搜索处理人"
            className="w-56"
            defaultItems={props.members}
            selectedKey={props.value || null}
            onSelectionChange={key => props.onValueChange(key ? String(key) : "")}
          >
            {member => (
              <AutocompleteItem key={member.memberId} textValue={member.alias}>
                {member.alias}
              </AutocompleteItem>
            )}
          </Autocomplete>
          {props.value && (
            <Button size="sm" variant="light" onPress={() => props.onValueChange("")}>
              显示全部处理人
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

function TicketDetailDrawer(props: {
  event: PublicEvent
  identity: IdentityContext
  isOpen: boolean
  onEventUpdated: (event: RepairEvent) => void
  onOpenChange: (isOpen: boolean) => void
  onClose: () => void
  onDelete: () => void
  onEdit: () => void
}) {
  const { isOpen, onOpenChange, onClose } = props
  const [isLoading, setIsLoading] = useState("")

  const eventDetailRef = useRef<EventDetailRef>(null)

  const [availableActions, setAvailableActions] = useState<EventAction[]>([])

  useEffect(() => {
    if (!props.event || !props.identity?.member || !props.identity?.userInfo?.roles) {
      return
    }
    setAvailableActions(getAvailableEventActions(props.event, props.identity))
  }, [props.event, props.identity])

  const onEventUpdated = async (event: RepairEvent) => {
    props.onEventUpdated(event)
    const res = await eventDetailRef.current?.refresh()
    console.log("onEventUpdated", res)
    if (!res || !props.identity?.member || !props.identity?.userInfo?.roles) {
      return
    }
    setAvailableActions(getAvailableEventActions(res, props.identity))
  }

  return (
    <Drawer isOpen={isOpen} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
          <h2 className="text-xl sm:text-2xl font-bold">维修详情</h2>
          {isLoading && <span className="text-sm text-gray-500">{isLoading}</span>}
        </DrawerHeader>
        <DrawerBody className="px-4 sm:px-6">
          <EventDetail
            ref={eventDetailRef}
            eventId={props.event?.eventId}
            token={props.identity?.token}
            currentMemberId={props.identity?.member?.memberId}
            isAdmin={props.identity?.userInfo?.roles?.some(role => role.toLowerCase() === "repair admin")}
          >
            {
              event => (
                <div className="mb-8 sm:mb-12 flex flex-col gap-3 sm:gap-2">
                  {
                    availableActions?.map((action) => {
                      return (
                        <action.jsxHandler
                          key={action.action}
                          event={event}
                          isLoading={isLoading}
                          identityContext={props.identity}
                          onUpdated={onEventUpdated}
                          onLoading={(action) => {
                            setIsLoading(action)
                          }}
                        >
                        </action.jsxHandler>
                      )
                    }) || <></>
                  }
                </div>
              )
            }
          </EventDetail>
        </DrawerBody>
        <DrawerFooter className="px-4 sm:px-6">
          <Button variant="flat" onPress={onClose} className="w-full sm:w-auto">
            关闭
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

export const validateRepairRole = (roles: string[]) => {
  const acceptableRoles = ["repair admin", "repair member"]
  return roles.some(role => acceptableRoles.includes(role.toLowerCase()))
}

export default function App() {
  const [isLoading, setIsLoading] = useState(true)

  // Initialize state from URL query params
  const getInitialPage = () => {
    const params = new URLSearchParams(window.location.search)
    const pageParam = params.get("page")
    return pageParam ? parseInt(pageParam, 10) : 1
  }

  const getInitialStatusFilter = () => {
    const params = new URLSearchParams(window.location.search)
    const statusParam = params.get("status")
    if (statusParam) {
      return statusParam.split(",").filter(Boolean)
    }
    return UserEventStatus.filter(v => v.status !== EventStatus.cancelled).map(v => v.status)
  }

  const [page, setPage] = useState(getInitialPage())
  const rowsPerPage = 10
  const [totalCount, setTotalCount] = useState(0)
  const [statusFilter, setStatusFilter] = useState<string[]>(getInitialStatusFilter())
  const [memberFilter, setMemberFilter] = useState(() => new URLSearchParams(window.location.search).get("member") ?? "")
  const [members, setMembers] = useState<PublicMember[]>([])
  const { isOpen, onOpen, onOpenChange } = useDisclosure()
  const [userInfo, setUserInfo] = useState<UserInfoResponse>()
  const [currentMember, setCurrentMember] = useState<PublicMember>()
  const [token, setToken] = useState<string>()
  const [errorMessage, setErrorMessage] = useState<string>("")

  useEffect(() => {
    const check = async () => {
      const adminPath = "/repair/admin"
      const authenticated = await makeLogtoClient().isAuthenticated()
      if (!authenticated) {
        window.location.href = `/repair/login-hint?redirectUrl=${adminPath}`
        return
      }
      const claims = await makeLogtoClient().getIdTokenClaims()
      // The member may have accepted an invitation since this ID token was issued.
      const res = validateRepairRole(claims.roles ?? []) ? claims : await makeLogtoClient().fetchUserInfo()
      const token = await makeLogtoClient().getAccessToken()
      setToken(token)
      const hasRole = validateRepairRole(res.roles ?? [])
      if (!hasRole) {
        window.location.href = `/repair/login-hint?redirectUrl=${adminPath}&reason=no-role`
        return
      }
      setUserInfo(res)

      const { data } = await saturdayClient.GET("/member", {
        params: {
          header: {
            Authorization: `Bearer ${token}`,
          },
        },
      })
      if (!data) {
        setErrorMessage("无法加载你的成员信息，请联系管理员确认你的账号已登记为维修成员。")
        return
      }
      setCurrentMember(data)
    }
    check()
    saturdayClient.GET("/members", { params: { query: { offset: 0, limit: 500 } } })
      .then(({ data }) => setMembers((data ?? []).filter(m => m.alias)))
  }, [])

  // Handle eventid query parameter to auto-open event detail
  useEffect(() => {
    const loadEventFromUrl = async () => {
      if (!token) return // Wait for authentication

      const params = new URLSearchParams(window.location.search)
      const eventId = params.get("eventid")

      if (eventId) {
        try {
          const { data, error } = await saturdayClient.GET("/events/{eventId}", {
            params: {
              path: {
                eventId: eventId,
              },
            },
          })

          if (error || !data) {
            setErrorMessage(`无法找到工单 #${eventId}，该工单可能不存在或已被删除`)
          }
          else {
            setActiveEvent(data as PublicEvent)
            onOpen()
          }
        }
        catch (err) {
          console.log("Error loading event from URL:", err)
          setErrorMessage(`加载工单 #${eventId} 时出错`)
        }
      }
    }

    loadEventFromUrl()
  }, [token])

  const list = useAsyncList<PublicEvent>({
    async load() {
      setIsLoading(true)
      const offset = (page - 1) * rowsPerPage
      const { data, response } = await saturdayClient.GET("/events", {
        params: {
          query: {
            order: "DESC",
            offset: offset,
            limit: rowsPerPage,
            status: statusFilter.length > 0 ? statusFilter : null,
            memberId: memberFilter || undefined,
          },
        },
      })

      // Extract total count from response headers
      const totalCountHeader = response.headers.get("X-Total-Count")
      if (totalCountHeader) {
        setTotalCount(parseInt(totalCountHeader, 10))
      }

      setIsLoading(false)

      return {
        items: data,
      }
    },
    async sort({ items, sortDescriptor }) {
      return {
        items: items.sort((a, b) => {
          const first = a[sortDescriptor.column]
          const second = b[sortDescriptor.column]
          let cmp = (parseInt(first) || first) < (parseInt(second) || second) ? -1 : 1

          if (sortDescriptor.direction === "descending") {
            cmp *= -1
          }

          return cmp
        }),
      }
    },
  })

  // Items are now paginated and filtered by the server
  const items = useMemo(() => {
    return list.items
  }, [list.items])

  const pages = useMemo(() => {
    return Math.ceil(totalCount / rowsPerPage)
  }, [totalCount, rowsPerPage])

  // Update URL query params when page or statusFilter changes
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    params.set("page", page.toString())
    if (statusFilter.length > 0) {
      params.set("status", statusFilter.join(","))
    }
    else {
      params.delete("status")
    }
    if (memberFilter) {
      params.set("member", memberFilter)
    }
    else {
      params.delete("member")
    }
    const newUrl = `${window.location.pathname}?${params.toString()}`
    window.history.replaceState({}, "", newUrl)
  }, [page, statusFilter, memberFilter])

  useEffect(() => {
    setPage(1)
    list.reload()
  }, [statusFilter, memberFilter])

  useEffect(() => {
    list.reload()
  }, [page])

  const columns: {
    key: string
    label: string
    allowSorting?: boolean
    content?: JSX.Element
  }[] = [
    {
      key: "eventId",
      label: "单号",
    },
    {
      key: "problem",
      label: "问题描述",
    },
    {
      key: "model",
      label: "型号",
    },
    {
      key: "size",
      label: "工作量",
    },
    {
      key: "memberId",
      label: "处理人",
      content: (
        <div className="flex items-center gap-2">
          处理人
          <MemberFilter members={members} value={memberFilter} onValueChange={setMemberFilter} />
        </div>
      ),
    },
    {
      key: "gmtCreate",
      label: "创建时间",
    },
    {
      key: "status",
      label: "状态",
      content: (
        <div className="flex items-center gap-2">
          状态
          <CheckboxPopover value={statusFilter} onValueChange={setStatusFilter}></CheckboxPopover>
        </div>
      ),
    },
    {
      key: "actions",
      label: "操作",
    },
  ]

  const [activeEvent, setActiveEvent] = useState<PublicEvent>()
  const onOpenEventDetail = (event: PublicEvent) => {
    setActiveEvent(event)
    onOpen()

    // Update URL with eventid
    const params = new URLSearchParams(window.location.search)
    params.set("eventid", event.eventId)
    const newUrl = `${window.location.pathname}?${params.toString()}`
    window.history.replaceState({}, "", newUrl)
  }

  const handleDrawerOpenChange = (isOpen: boolean) => {
    onOpenChange()

    // Remove eventid from URL when drawer is closed
    if (!isOpen) {
      const params = new URLSearchParams(window.location.search)
      params.delete("eventid")
      const newUrl = `${window.location.pathname}?${params.toString()}`
      window.history.replaceState({}, "", newUrl)
    }
  }

  const MobileEventCard = ({ event }: { event: PublicEvent }) => (
    <button className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm flex flex-col gap-1 text-start" onClick={() => onOpenEventDetail(event)}>
      <div className="flex justify-between">
        <div className="flex">
          <span className="text font-medium text-gray-400 ml-1">#{event.eventId} </span>
        </div>
        <div className="flex items-center">
          <EventStatusChip status={event.status} size="sm" />
        </div>
      </div>
      <div className="text font-medium text-gray-900 line-clamp-2 h-12">
        {event.problem}
      </div>

      <div className="flex items-center justify-between gap-4 text-sm text-gray-600">
        <div className="grow flex items-center gap-2 min-w-0">

          <div className="flex items-center gap-1 text-nowrap">
            <svg className="fill-gray-600" xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="24px" fill="#1f1f1f"><path d="M200-80q-33 0-56.5-23.5T120-160v-560q0-33 23.5-56.5T200-800h40v-80h80v80h320v-80h80v80h40q33 0 56.5 23.5T840-720v560q0 33-23.5 56.5T760-80H200Zm0-80h560v-400H200v400Zm0-480h560v-80H200v80Zm0 0v-80 80Zm280 240q-17 0-28.5-11.5T440-440q0-17 11.5-28.5T480-480q17 0 28.5 11.5T520-440q0 17-11.5 28.5T480-400Zm-160 0q-17 0-28.5-11.5T280-440q0-17 11.5-28.5T320-480q17 0 28.5 11.5T360-440q0 17-11.5 28.5T320-400Zm320 0q-17 0-28.5-11.5T600-440q0-17 11.5-28.5T640-480q17 0 28.5 11.5T680-440q0 17-11.5 28.5T640-400ZM480-240q-17 0-28.5-11.5T440-280q0-17 11.5-28.5T480-320q17 0 28.5 11.5T520-280q0 17-11.5 28.5T480-240Zm-160 0q-17 0-28.5-11.5T280-280q0-17 11.5-28.5T320-320q17 0 28.5 11.5T360-280q0 17-11.5 28.5T320-240Zm320 0q-17 0-28.5-11.5T600-280q0-17 11.5-28.5T640-320q17 0 28.5 11.5T680-280q0 17-11.5 28.5T640-240Z" /></svg>
            { dayjs(event.gmtCreate).format("YYYY-MM-DD HH:mm") }
          </div>

          {event.model && (
            <div className="flex items-center gap-1 grow min-w-0">
              <svg className="fill-gray-600 shrink-0" xmlns="http://www.w3.org/2000/svg" height="18px" viewBox="0 -960 960 960" width="24px" fill="#1f1f1f"><path d="M40-120v-80h880v80H40Zm120-120q-33 0-56.5-23.5T80-320v-440q0-33 23.5-56.5T160-840h640q33 0 56.5 23.5T880-760v440q0 33-23.5 56.5T800-240H160Zm0-80h640v-440H160v440Zm0 0v-440 440Z" /></svg>

              <span className="truncate block min-w-0">
                {event.model}
              </span>
            </div>
          )}

        </div>
        {event.member && (
          <div className="flex items-center gap-2 ">
            <User
              avatarProps={{ radius: "full", src: event.member.avatar, size: "sm" }}
              name=""
              classNames={{
                base: "justify-start",
                name: "text-sm",
                description: "text-xs",
              }}
            />
          </div>
        )}
      </div>
    </button>
  )

  const renderCell = useCallback((event: PublicEvent, columnKey: string | number) => {
    const cellValue = event[columnKey]

    switch (columnKey) {
      case "problem":
        return (
          <div className="max-w-40 line-clamp-2 overflow-hidden text-ellipsis">
            {cellValue}
          </div>
        )
      case "memberId":
        return (
          event.member
            ? (
                <User
                  avatarProps={{ radius: "full", src: event.member.avatar, size: "sm" }}
                  name={event.member.alias}
                  description={event.member.memberId}
                >
                  {event.member.alias}
                </User>
              )
            : <></>
        )
      case "size":
        return (
          cellValue ? <Chip size="sm">{"size:" + cellValue}</Chip> : <></>
        )
      case "gmtCreate":
        return (
          <span>
            {dayjs(cellValue).format("YYYY-MM-DD HH:mm")}
          </span>
        )
      case "status":
        return EventStatusChip({
          status: cellValue,
          size: "sm",
        })
      case "actions":
        return (
          <Button onPress={() => onOpenEventDetail(event)} size="sm" isIconOnly variant="light">
            <span className="text-lg text-default-400 cursor-pointer active:opacity-50">
              <EyeIcon />
            </span>
          </Button>
        )

      default:
        return cellValue
    }
  }, [])
  return (
    <section className="box-border max-w-full px-4 sm:px-6 lg:max-w-[1024px] lg:px-[22px] mx-auto mb-16 sm:mb-24">
      <div className="mt-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="text-xl sm:text-2xl font-bold">维修管理</div>
        <div className="flex gap-2 w-full sm:w-auto">
          {token && <NotificationPreferences token={token} />}
          {token && currentMember && userInfo?.roles?.includes("Repair Admin") && <ProvisionMember token={token} />}
          {userInfo?.roles?.find(v => v.toLowerCase() == "repair admin") && (
            <ExportExcelModal />
          )}
        </div>
      </div>
      <div className="my-8 flex flex-col gap-4">
        {/* Mobile Cards Layout */}
        <div className="block sm:hidden">
          {/* Filter Section for Mobile */}
          <div className="mb-4 flex items-center gap-2">
            <span className="text-sm font-medium">筛选状态:</span>
            <CheckboxPopover value={statusFilter} onValueChange={setStatusFilter} />
            <span className="text-sm font-medium ml-2">处理人:</span>
            <MemberFilter members={members} value={memberFilter} onValueChange={setMemberFilter} />
          </div>

          <div className="min-h-[600px]">
            {isLoading
              ? (
                  <div className="flex justify-center py-8">
                    <Spinner label="Loading..." />
                  </div>
                )
              : (
                  <div className="flex flex-col gap-4">
                    {items.map(event => (
                      <MobileEventCard key={event.eventId} event={event} />
                    ))}
                    {items.length === 0 && (
                      <div className="text-center py-8 text-gray-500">
                        暂无维修记录
                      </div>
                    )}
                  </div>
                )}
          </div>

          {/* Mobile Pagination */}
          <div className="mt-6 flex justify-center">
            <Pagination
              isCompact
              showControls
              showShadow
              color="secondary"
              page={page}
              total={pages}
              onChange={page => setPage(page)}
            />
          </div>
        </div>

        {/* Desktop Table Layout */}
        <div className="hidden sm:block">
          <Table
            aria-label="Example table with dynamic content"
            sortDescriptor={list.sortDescriptor}
            onSortChange={list.sort}
            bottomContent={(
              <div className="flex w-full justify-center">
                <Pagination
                  isCompact
                  showControls
                  showShadow
                  color="secondary"
                  page={page}
                  total={pages}
                  onChange={page => setPage(page)}
                />
              </div>
            )}
          >
            <TableHeader columns={columns}>
              {column => <TableColumn key={column.key} allowsSorting={column.allowSorting} children={column.content ?? <div>{column.label}</div>}></TableColumn>}
            </TableHeader>
            <TableBody isLoading={isLoading} items={items} loadingContent={<Spinner label="Loading..." />}>
              {item => (
                <TableRow key={item.eventId}>
                  {columnKey => <TableCell>{renderCell(item, columnKey)}</TableCell>}
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
      <TicketDetailDrawer
        event={activeEvent}
        onEventUpdated={list.reload}
        identity={
          {
            member: currentMember,
            userInfo: userInfo,
            token: token,
          }
        }
        isOpen={isOpen}
        onOpenChange={handleDrawerOpenChange}
        onClose={() => handleDrawerOpenChange(false)}
        onDelete={() => {}}
        onEdit={() => {}}
      >
      </TicketDetailDrawer>

      {/* Error Message Display */}
      {errorMessage && (
        <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 z-50 max-w-md w-full mx-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 shadow-lg">
            <div className="flex items-start gap-3">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-red-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="flex-1">
                <p className="text-sm font-medium text-red-800">{errorMessage}</p>
              </div>
              <button
                onClick={() => setErrorMessage("")}
                className="text-red-400 hover:text-red-600 flex-shrink-0"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
