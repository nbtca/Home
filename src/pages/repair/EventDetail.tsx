import { forwardRef, useRef, useEffect, useImperativeHandle, useMemo, useState } from "react"
import type { components } from "../../types/saturday"
import { saturdayClient } from "../../utils/client"
import { makeLogtoClient } from "../../utils/auth"
import { Textarea, Input, Chip, Skeleton } from "@heroui/react"
import type { PublicMember } from "../../store/member"
import dayjs from "dayjs"
import { EventStatus, UserEventAction } from "../../types/event"
import EventPhotos from "./EventPhotos"

type PublicEvent = components["schemas"]["PublicEvent"]
type Event = components["schemas"]["Event"]
type EventLog = components["schemas"]["EventLog"]

function EventLogItem(props: {
  eventLog: EventLog
  actor?: PublicMember
}) {
  return (
    <div className="py-1 flex items-center">
      <div>
        <div className="flex items-center">
          <div className="mr-4">
            {
              UserEventAction.find(v => v.action === props.eventLog.action)?.text || props.eventLog.action
            }
          </div>
          <div className="flex items-center">
            {
              props.actor?.avatar
                ? <img src={props.actor?.avatar} alt="actor avatar" className="w-6 aspect-square rounded-full" />
                : <></>
            }
            <span className="text-gray-600 ml-2">
              {
                props.actor ? props.actor.alias : ""
              }
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-2 items-center mt-1 text-gray-600">
          {dayjs(props.eventLog.gmtCreate).format("YYYY-MM-DD HH:mm")}
        </div>
      </div>

    </div>
  )
}

export function EventStatusChip(props: {
  size?: "sm" | "md" | "lg"
  status: string
}) {
  const size = props.size || "md"
  switch (props.status) {
    case EventStatus.open:
      return <Chip size={size}>未开始</Chip>
    case EventStatus.accepted:
      return <Chip size={size} color="primary">维修中</Chip>
    case EventStatus.committed:
      return <Chip size={size} color="secondary">待审核</Chip>
    case EventStatus.closed:
      return <Chip size={size} color="success">已完成</Chip>
    case EventStatus.cancelled:
      return <Chip size={size}>已取消</Chip>
  }
}

const filterEventLog = (event: PublicEvent) => {
  const eventLogs = event.logs
  const filteredLogs: (EventLog & { actor?: PublicMember })[] = []
  // find the first log that action is "create"
  const createLog = eventLogs.find(log => log.action === "create")
  if (createLog) filteredLogs.push(createLog)
  // find the first log that action is "cancel"
  const cancelLog = eventLogs.find(log => log.action === "cancel")
  if (cancelLog) {
    filteredLogs.push(cancelLog)
    return filteredLogs
  }
  // find the last log that action is "accept"
  const acceptLog = eventLogs.findLast(log => log.action === "accept")
  if (acceptLog) {
    filteredLogs.push({
      ...acceptLog,
      actor: event.assignee,
    })
  }
  // find the last log that action is "close"
  const closeLog = eventLogs.findLast(log => log.action === "close")
  if (closeLog) {
    filteredLogs.push({
      ...closeLog,
      actor: event.closedBy,
    })
  }
  return filteredLogs
}
export type EventDetailRef = {
  refresh: () => Promise<PublicEvent | undefined>
  event: PublicEvent | undefined
}
const EventDetail = forwardRef<EventDetailRef, {
  eventId?: number
  onRefresh?: () => void
  action?: React.ReactNode
  children?: (event: PublicEvent) => React.ReactNode
  token?: string
  technicianView?: boolean
}>((props, ref) => {
      const [event, setEvent] = useState<PublicEvent | undefined>()
      const [detail, setDetail] = useState<Event>()
      const [contact, setContact] = useState<components["schemas"]["RepairContact"]>()
      const generation = useRef(0)
      const refresh = async () => {
        const request = ++generation.current
        setDetail(undefined)
        setContact(undefined)
        const id = props.eventId ?? new URLSearchParams(window.location.search).get("eventId")
        if (!id) return
        const token = props.token ? await makeLogtoClient().getAccessToken() : undefined
        const path = { EventId: String(id) }
        const { data } = await saturdayClient.GET("/events/{EventId}", {
          params: { path },
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (request !== generation.current) return
        setEvent(data)
        if (!data || !token) return data
        const params = { path, header: { Authorization: `Bearer ${token}` } }
        if (data.availableActions.includes("viewDetail")) {
          const response = props.technicianView
            ? await saturdayClient.GET("/member/events/{EventId}", { params })
            : await saturdayClient.GET("/client/events/{EventId}", { params })
          if (request !== generation.current) return
          setDetail(response.data)
        }
        if (data.availableActions.includes("viewContact")) {
          const response = await saturdayClient.GET("/events/{EventId}/contact", { params })
          if (request !== generation.current) return
          setContact(response.data)
        }
        return data
      }

      const canUpload = !!props.technicianView && !!event?.availableActions.includes("managePhotos")
      const repairDescription = useMemo(() => {
        return detail?.logs?.findLast(v => v.action === "commit" || v.action === "alterCommit")?.description
      }, [detail])

      useEffect(() => {
        setEvent(undefined)
        void refresh()
        return () => {
          generation.current++
        }
      }, [props.eventId, props.token, props.technicianView])

      // 暴露给父组件的方法
      useImperativeHandle(ref, () => ({
        refresh,
        event,
      }))

      return (
        event
          ? (
              <section className="box-border">
                <div className="">
                  <h2 className="text-2xl font-bold">维修详情</h2>
                  <div className="flex gap-2 items-center">
                    <span>
                      #{event.eventId}
                    </span>
                    <EventStatusChip status={event.status}></EventStatusChip>
                    {
                      event.size
                        ? <Chip>{"size:" + event.size}</Chip>
                        : <></>
                    }
                  </div>
                </div>
                <div className="my-6  flex flex-col gap-4">
                  <Textarea
                    label="问题描述"
                    readOnly
                    name="description"
                    value={event.problem || ""}
                  />
                  <Input
                    label="型号"
                    type="text"
                    value={event.model || ""}
                    readOnly
                  >
                  </Input>
                  {
                    contact?.value && (
                      <Input
                        label={contact.channel === "qq" ? "QQ" : "联系电话"}
                        value={contact.value}
                        readOnly
                      />
                    )
                  }
                  {
                    repairDescription
                      ? (
                          <Textarea
                            label="维修描述"
                            readOnly
                            name="description"
                            value={repairDescription || ""}
                          />
                        )
                      : <></>
                  }
                  {
                    detail && (canUpload || !!detail.photos?.length) && (
                      <EventPhotos
                        photos={detail.photos ?? []}
                        eventId={detail.eventId}
                        canUpload={canUpload}
                        onChanged={setDetail}
                        onExpired={refresh}
                      />
                    )
                  }
                  <div className="bg-gray-100 rounded-xl text-sm px-3 py-2 mt-2 ">
                    <div className="text-xs font-semibold text-gray-600 mb-1">
                      维修记录
                    </div>
                    {
                      filterEventLog(event).map((v, index) => {
                        return (
                          <EventLogItem key={index} actor={v.actor} eventLog={v} />
                        )
                      })
                    }
                  </div>
                </div>
                <div>
                  {props.children && props.children(event)}
                </div>
              </section>
            )
          : (
              <div className="flex flex-col gap-4">
                <Skeleton className="rounded-lg mb-4">
                  <div className="h-24 rounded-lg bg-default-300" />
                </Skeleton>
                <Skeleton className="rounded-lg">
                  <div className="h-24 rounded-lg bg-default-300" />
                </Skeleton>
                <Skeleton className="rounded-lg">
                  <div className="h-16 rounded-lg bg-default-300" />
                </Skeleton>
                <Skeleton className="rounded-lg">
                  <div className="h-24 rounded-lg bg-default-300" />
                </Skeleton>
              </div>
            )
      )
    })

export default EventDetail
