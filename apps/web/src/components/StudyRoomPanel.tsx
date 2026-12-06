import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Users } from 'lucide-react';

export interface StudyRoomMember {
  userId: string;
  nickname: string;
  avatarUrl?: string;
  avatarPreset?: string;
  isSelf: boolean;
  checkedIn: boolean;
  focusMinutes: number;
  questionsToday: number;
  cheersToday: number;
  cheeredByMe: boolean;
  lastActiveAt: number;
}

interface StudyRoomPanelProps {
  authToken?: string | null;
  currentUserId?: string;
  serverBaseUrl?: string;
  localTodayFocusMinutes?: number;
  localTodayQuestions?: number;
  onJumpProfile?: () => void;
}

export const StudyRoomPanel: React.FC<StudyRoomPanelProps> = ({
  authToken,
  currentUserId,
  serverBaseUrl,
  localTodayFocusMinutes = 0,
  localTodayQuestions = 0,
  onJumpProfile,
}) => {
  const [members, setMembers] = useState<StudyRoomMember[]>([]);
  const [activeTodayCount, setActiveTodayCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cheeringId, setCheeringId] = useState<string | null>(null);

  const loadStudyRoom = useCallback(async () => {
    if (!authToken || !serverBaseUrl) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${serverBaseUrl}/api/study-room`, {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: 'no-store',
      });
      const data = (await res.json()) as {
        ok: boolean;
        members?: StudyRoomMember[];
        activeTodayCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setMembers(Array.isArray(data.members) ? data.members : []);
      setActiveTodayCount(Number(data.activeTodayCount || 0));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '自习室加载失败，离线专注不受影响');
    } finally {
      setLoading(false);
    }
  }, [authToken, serverBaseUrl]);

  useEffect(() => {
    if (authToken && serverBaseUrl) {
      void loadStudyRoom();
    } else {
      setMembers([]);
      setErrorMsg(null);
    }
  }, [authToken, serverBaseUrl, loadStudyRoom]);

  const handleCheer = async (member: StudyRoomMember) => {
    if (!authToken || !serverBaseUrl || member.isSelf || member.cheeredByMe || cheeringId) return;
    setCheeringId(member.userId);
    // Optimistic update for responsive feedback
    setMembers((prev) =>
      prev.map((m) =>
        m.userId === member.userId
          ? { ...m, cheeredByMe: true, cheersToday: m.cheersToday + 1 }
          : m
      )
    );
    try {
      const res = await fetch(`${serverBaseUrl}/api/study-room/cheer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ targetUserId: member.userId }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        cheersToday?: number;
      };
      if (res.ok && data.ok && typeof data.cheersToday === 'number') {
        setMembers((prev) =>
          prev.map((m) =>
            m.userId === member.userId
              ? { ...m, cheeredByMe: true, cheersToday: data.cheersToday! }
              : m
          )
        );
      }
    } catch {
      // Revert optimistic increment on network failure
      setMembers((prev) =>
        prev.map((m) =>
          m.userId === member.userId
            ? { ...m, cheeredByMe: member.cheeredByMe, cheersToday: member.cheersToday }
            : m
        )
      );
    } finally {
      setCheeringId(null);
    }
  };

  return (
    <div className="card" style={{ padding: '14px 16px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span
            style={{
              width: 28,
              height: 28,
              borderRadius: 10,
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Users size={14} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>小岸熟人自习室</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              不设毒排名，只留并肩打卡与轻声加油
            </div>
          </div>
        </div>

        {authToken ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <span
              className="tabular"
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 999,
                background: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              今日 {activeTodayCount} 人在学
            </span>
            <button
              type="button"
              className="btn btn-icon"
              style={{ width: 28, height: 28 }}
              onClick={() => void loadStudyRoom()}
              disabled={loading}
              title="刷新自习室"
              aria-label="刷新自习室"
            >
              <RefreshCw size={13} />
            </button>
          </div>
        ) : null}
      </div>

      {!authToken ? (
        <div
          className="surface-pill"
          style={{
            padding: '12px 14px',
            borderRadius: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ flex: 1, minWidth: 180 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>
              本机今日已专注 {localTodayFocusMinutes} 分钟 · 已刷 {localTodayQuestions} 题
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.5 }}>
              登录云端账号即可看到今天一起备考的伙伴，互相点一次「加油」
            </div>
          </div>
          {onJumpProfile ? (
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ fontSize: 12, padding: '7px 14px' }}
              onClick={onJumpProfile}
            >
              去登录云端账号
            </button>
          ) : null}
        </div>
      ) : loading && members.length === 0 ? (
        <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '10px 4px', textAlign: 'center' }}>
          正在连接自习室…
        </div>
      ) : errorMsg && members.length === 0 ? (
        <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '8px 4px', textAlign: 'center' }}>
          {errorMsg}（离线专注计时不受影响）
        </div>
      ) : members.length === 0 ? (
        <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '8px 4px', textAlign: 'center' }}>
          自习室里暂时只有你开启同步记录，完成一轮专注就会自动打卡展示
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="tabular">
          {members.slice(0, 10).map((m) => {
            const isMe = m.isSelf || (currentUserId && m.userId === currentUserId);
            const focusShown = isMe ? Math.max(m.focusMinutes, localTodayFocusMinutes) : m.focusMinutes;
            const qShown = isMe ? Math.max(m.questionsToday, localTodayQuestions) : m.questionsToday;
            const active = m.checkedIn || (isMe && (localTodayFocusMinutes > 0 || localTodayQuestions > 0));
            const initialChar = (m.nickname || '岸').trim().slice(0, 1) || '岸';
            return (
              <div
                key={m.userId}
                className="surface-pill"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '9px 12px',
                  borderRadius: 14,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  {m.avatarUrl ? (
                    <img
                      src={m.avatarUrl}
                      alt={m.nickname}
                      width={32}
                      height={32}
                      style={{ width: 32, height: 32, borderRadius: 999, objectFit: 'cover', flexShrink: 0 }}
                    />
                  ) : (
                    <span
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 999,
                        background: active ? 'var(--accent-soft)' : 'var(--surface)',
                        color: active ? 'var(--accent)' : 'var(--text-muted)',
                        fontSize: 13,
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {initialChar}
                    </span>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {m.nickname}
                      </span>
                      {isMe ? (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: 999,
                            background: 'var(--accent-soft)',
                            color: 'var(--accent)',
                            flexShrink: 0,
                          }}
                        >
                          我
                        </span>
                      ) : null}
                    </div>
                    <div style={{ fontSize: 11, color: active ? 'var(--good)' : 'var(--text-muted)', marginTop: 1 }}>
                      {active
                        ? `今日已打卡 · 专注 ${focusShown} 分钟 · 刷题 ${qShown} 题`
                        : '今日暂未打卡 · 等待热身中'}
                    </div>
                  </div>
                </div>

                {isMe ? (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: 'var(--text-secondary)',
                      padding: '5px 10px',
                      borderRadius: 999,
                      background: 'var(--surface)',
                      flexShrink: 0,
                    }}
                  >
                    获加油 {m.cheersToday}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={m.cheeredByMe || cheeringId === m.userId}
                    onClick={() => void handleCheer(m)}
                    className={m.cheeredByMe ? 'chip chip--active' : 'btn btn-tonal btn-pill'}
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '5px 10px',
                      flexShrink: 0,
                      opacity: m.cheeredByMe ? 0.9 : 1,
                    }}
                  >
                    {m.cheeredByMe ? `已加油 ${m.cheersToday}` : `加油 ${m.cheersToday > 0 ? m.cheersToday : ''}`.trim()}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
