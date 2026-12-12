import React from 'react';
import { recordClientError, submitDiagnosticSnapshot } from '../utils/clientDiagnostics';

interface AppErrorBoundaryProps {
  scopeLabel?: string;
  onResetToHome?: () => void;
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isChunkError: boolean;
  copied: boolean;
  diagStatus: 'idle' | 'sending' | 'ok' | 'err';
  diagMsg: string;
}

const STORAGE_KEY = 'xingce_assistant_v1';

function isChunkLoadFailure(error: unknown): boolean {
  const msg = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  return /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
    msg
  );
}

/**
 * 全站与页面级异常兜底边界：
 * 发生分包加载失败或运行时异常时不白屏崩溃，保留导出本机救命备份与强刷恢复入口。
 */
export class AppErrorBoundary extends React.Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isChunkError: false,
      copied: false,
      diagStatus: 'idle',
      diagMsg: '',
    };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || '未知界面异常',
      isChunkError: isChunkLoadFailure(error),
      copied: false,
      diagStatus: 'idle',
      diagMsg: '',
    };
  }

  componentDidCatch(error: Error): void {
    recordClientError(this.props.scopeLabel || 'AppErrorBoundary', error);
  }

  private handleReset = () => {
    this.setState({
      hasError: false,
      errorMessage: '',
      isChunkError: false,
      copied: false,
      diagStatus: 'idle',
      diagMsg: '',
    });
    this.props.onResetToHome?.();
  };

  private handleReportDiagnostics = async () => {
    this.setState({ diagStatus: 'sending', diagMsg: '' });
    const res = await submitDiagnosticSnapshot({
      scope: this.props.scopeLabel || 'AppErrorBoundary',
      errorMessage: this.state.errorMessage || 'boundary_caught',
      syncStatus: 'unknown',
    });
    this.setState({
      diagStatus: res.ok ? 'ok' : 'err',
      diagMsg: res.message,
    });
  };

  private handleHardRefresh = async () => {
    try {
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // ignore cache cleanup failures
    }
    window.location.reload();
  };

  private handleRescueExport = () => {
    try {
      const nativeRaw = window.XingceNative?.readLearningStorage?.(STORAGE_KEY);
      const webRaw = localStorage.getItem(STORAGE_KEY);
      const raw = nativeRaw || webRaw;
      if (!raw) {
        window.alert('本机当前没有可导出的学习备份。');
        return;
      }
      const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `xiaoan-rescue-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      window.alert('导出失败，请截屏或复制错误后重启应用。');
    }
  };

  private handleCopyError = async () => {
    const label = this.props.scopeLabel || '界面';
    const text = `[小岸异常诊断 · ${label}] ${this.state.errorMessage}`;
    try {
      await navigator.clipboard?.writeText(text);
      this.setState({ copied: true });
    } catch {
      window.alert(text);
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const scope = this.props.scopeLabel || '当前页面';
    return (
      <div className="app-shell app-shell--no-tab" style={{ justifyContent: 'center', minHeight: '72vh' }}>
        <div
          className="card"
          style={{
            padding: 20,
            borderRadius: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            maxWidth: 460,
            margin: '0 auto',
            width: '100%',
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
            {this.state.isChunkError ? '版本资源已更新，需刷新页面' : `${scope}遇到临时异常`}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {this.state.isChunkError
              ? '服务端刚发布了新版静态资源，旧缓存分包已失效。你的学习记录安全保存在本机，点下方刷新即可恢复。'
              : '你的学习记录和错题已安全保存在本机，不会因本次异常丢失。可先返回首页重试或导出救命备份。'}
          </div>
          <div
            style={{
              fontSize: 12,
              color: 'var(--text-muted)',
              background: 'var(--surface-alt)',
              padding: '8px 10px',
              borderRadius: 14,
              wordBreak: 'break-all',
            }}
          >
            {this.state.errorMessage}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button type="button" className="btn btn-primary btn-pill" style={{ padding: '11px' }} onClick={this.handleReset}>
              {this.props.onResetToHome ? '尝试恢复并返回首页' : '重试加载'}
            </button>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '11px' }}
              onClick={() => void this.handleHardRefresh()}
            >
              强制刷新最新资源
            </button>
            <button
              type="button"
              className="btn btn-soft btn-pill"
              style={{ padding: '10px', fontSize: 13 }}
              onClick={this.handleRescueExport}
            >
              导出本机救命备份 (.json)
            </button>
            <button
              type="button"
              className="btn btn-soft btn-pill"
              style={{ padding: '10px', fontSize: 13 }}
              disabled={this.state.diagStatus === 'sending' || this.state.diagStatus === 'ok'}
              onClick={() => void this.handleReportDiagnostics()}
            >
              {this.state.diagStatus === 'sending'
                ? '正在发送脱敏诊断…'
                : this.state.diagStatus === 'ok'
                  ? '✓ 已提交脱敏诊断'
                  : '一键上报脱敏诊断（不含笔记与账号）'}
            </button>
            {this.state.diagMsg ? (
              <div style={{ fontSize: 12, textAlign: 'center', color: this.state.diagStatus === 'ok' ? 'var(--good)' : 'var(--text-muted)' }}>
                {this.state.diagMsg}
              </div>
            ) : null}
            <button
              type="button"
              className="btn btn-ghost btn-pill"
              style={{ padding: '8px', fontSize: 12 }}
              onClick={() => void this.handleCopyError()}
            >
              {this.state.copied ? '已复制错误信息' : '复制报错信息'}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
