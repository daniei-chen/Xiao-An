import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { MockExamEntry, uid } from '@xingce/core';
import { registerBackHandler } from '../../utils/nativeBridge';

interface MockExamSheetProps {
  open: boolean;
  onClose: () => void;
  onSave: (entry: MockExamEntry) => void;
}

/**
 * 复盘中心 — 套卷模考成绩录入弹窗。
 */
export const MockExamSheet: React.FC<MockExamSheetProps> = ({ open, onClose, onSave }) => {
  const [title, setTitle] = useState('');
  const [score, setScore] = useState('');
  const [dataAcc, setDataAcc] = useState('');
  const [logicAcc, setLogicAcc] = useState('');
  const [verbalAcc, setVerbalAcc] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const unreg = registerBackHandler(() => {
      onClose();
      return true;
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      unreg();
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSave = () => {
    const scoreNum = Number(score);
    if (!title.trim() || Number.isNaN(scoreNum) || scoreNum <= 0) return;
    onSave({
      id: uid('mock'),
      timestamp: Date.now(),
      title: title.trim(),
      totalScore: Math.round(scoreNum * 10) / 10,
      dataAcc: dataAcc ? Number(dataAcc) : undefined,
      logicAcc: logicAcc ? Number(logicAcc) : undefined,
      verbalAcc: verbalAcc ? Number(verbalAcc) : undefined,
      note: note.trim() || undefined,
    });
    setTitle('');
    setScore('');
    setDataAcc('');
    setLogicAcc('');
    setVerbalAcc('');
    setNote('');
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="记录套卷模考成绩" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-grabber" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>记录一次套卷模考</span>
          <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input
            className="input-field"
            placeholder="套卷名称（如：2026安徽省考行测真题）"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            type="number"
            step="0.5"
            className="input-field tabular"
            placeholder="总分（如：76.5）"
            value={score}
            onChange={(e) => setScore(e.target.value)}
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <input
              type="number"
              className="input-field tabular"
              placeholder="资料 %"
              value={dataAcc}
              onChange={(e) => setDataAcc(e.target.value)}
            />
            <input
              type="number"
              className="input-field tabular"
              placeholder="判断 %"
              value={logicAcc}
              onChange={(e) => setLogicAcc(e.target.value)}
            />
            <input
              type="number"
              className="input-field tabular"
              placeholder="言语 %"
              value={verbalAcc}
              onChange={(e) => setVerbalAcc(e.target.value)}
            />
          </div>
          <input
            className="input-field"
            placeholder="复盘一句话（如：图推超时4分钟，资料95%）"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ padding: 13, marginTop: 4 }}
            onClick={handleSave}
          >
            保存模考记录
          </button>
        </div>
      </div>
    </div>
  );
};
