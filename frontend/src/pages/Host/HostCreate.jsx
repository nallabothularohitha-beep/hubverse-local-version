import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import { useSmartBack } from '../../utils/navigation';
import { db, auth } from '../../config/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, addDoc, setDoc, doc, getDoc, serverTimestamp, Timestamp, deleteDoc, query, where, getDocs } from 'firebase/firestore';
import UploadService from '../../services/UploadService';
import CacheStore from '../../utils/CacheStore';
import SmoothSelect from './SmoothSelect';
import { motion, AnimatePresence } from 'framer-motion';
import './HostCreate.css';

// Reuse assets where possible
import tagIcon from '../../assets/bookmark.svg';

// ── Themed date & time pickers (replace native browser widgets) ──
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const pad2 = (n) => String(n).padStart(2, '0');

const parseISODate = (str) => {
    if (!str) return null;
    const [y, m, d] = str.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
};

const formatISODate = (date) => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const formatDisplayDate = (str) => {
    const d = parseISODate(str);
    if (!d) return '';
    return `${d.getDate()} ${MONTH_NAMES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
};

const formatDisplayTime = (str) => {
    if (!str) return '';
    const [hStr, mStr] = str.split(':');
    let h = parseInt(hStr, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    return `${h}:${mStr} ${ampm}`;
};

const useHcClickOutside = (ref, onOutside) => {
    useEffect(() => {
        const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) onOutside(); };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [ref, onOutside]);
};

const HcDatePicker = ({ value, onChange, placeholder = 'Select date' }) => {
    const [open, setOpen] = useState(false);
    const selected = parseISODate(value);
    const [viewDate, setViewDate] = useState(selected || new Date());
    const wrapRef = useRef(null);
    useHcClickOutside(wrapRef, () => setOpen(false));

    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDayOffset = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDayOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);

    const today = new Date();
    const isSameDay = (d) => selected && selected.getFullYear() === year && selected.getMonth() === month && selected.getDate() === d;
    const isToday = (d) => today.getFullYear() === year && today.getMonth() === month && today.getDate() === d;

    const pick = (d) => {
        onChange(formatISODate(new Date(year, month, d)));
        setOpen(false);
    };

    return (
        <div className="hc-dt-wrap" ref={wrapRef}>
            <button type="button" className="hc-dt-field" onClick={() => setOpen(o => !o)}>
                <span className={value ? '' : 'hc-dt-placeholder'}>{value ? formatDisplayDate(value) : placeholder}</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
            </button>
            {open && (
                <div className="hc-dt-popover hc-dt-cal-popover">
                    <div className="hc-dt-cal-header">
                        <button type="button" className="hc-dt-nav-btn" onClick={() => setViewDate(new Date(year, month - 1, 1))}>‹</button>
                        <span className="hc-dt-cal-title">{MONTH_NAMES[month]} {year}</span>
                        <button type="button" className="hc-dt-nav-btn" onClick={() => setViewDate(new Date(year, month + 1, 1))}>›</button>
                    </div>
                    <div className="hc-dt-cal-daylabels">
                        {DAY_LABELS.map((l, i) => <span key={i}>{l}</span>)}
                    </div>
                    <div className="hc-dt-cal-grid">
                        {cells.map((d, i) => d === null
                            ? <span key={i} className="hc-dt-cal-day empty" />
                            : <button type="button" key={i} className={`hc-dt-cal-day ${isSameDay(d) ? 'active' : ''} ${isToday(d) && !isSameDay(d) ? 'today' : ''}`} onClick={() => pick(d)}>{d}</button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

const HcTimePicker = ({ value, onChange, placeholder = 'Select time' }) => {
    const [open, setOpen] = useState(false);
    const wrapRef = useRef(null);
    const hourListRef = useRef(null);
    const minListRef = useRef(null);
    useHcClickOutside(wrapRef, () => setOpen(false));

    let h24 = 9, m = 0;
    if (value) { const [hs, ms] = value.split(':'); h24 = parseInt(hs, 10); m = parseInt(ms, 10); }
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    let h12 = h24 % 12; if (h12 === 0) h12 = 12;

    useEffect(() => {
        if (open) {
            setTimeout(() => {
                hourListRef.current?.querySelector('.active')?.scrollIntoView({ block: 'center' });
                minListRef.current?.querySelector('.active')?.scrollIntoView({ block: 'center' });
            }, 0);
        }
    }, [open]);

    const commit = (nh12, nm, nAmpm) => {
        let hh = nh12 % 12;
        if (nAmpm === 'PM') hh += 12;
        onChange(`${pad2(hh)}:${pad2(nm)}`);
    };

    const hours = Array.from({ length: 12 }, (_, i) => i + 1);
    const minuteOptions = Array.from({ length: 12 }, (_, i) => i * 5);
    if (!minuteOptions.includes(m)) { minuteOptions.push(m); minuteOptions.sort((a, b) => a - b); }

    return (
        <div className="hc-dt-wrap" ref={wrapRef}>
            <button type="button" className="hc-dt-field" onClick={() => setOpen(o => !o)}>
                <span className={value ? '' : 'hc-dt-placeholder'}>{value ? formatDisplayTime(value) : placeholder}</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
            </button>
            {open && (
                <div className="hc-dt-popover hc-dt-time-popover">
                    <div className="hc-time-cols">
                        <div className="hc-time-col" ref={hourListRef}>
                            {hours.map(hh => (
                                <button type="button" key={hh} className={`hc-time-item ${hh === h12 ? 'active' : ''}`} onClick={() => commit(hh, m, ampm)}>{hh}</button>
                            ))}
                        </div>
                        <div className="hc-time-col" ref={minListRef}>
                            {minuteOptions.map(mm => (
                                <button type="button" key={mm} className={`hc-time-item ${mm === m ? 'active' : ''}`} onClick={() => commit(h12, mm, ampm)}>{pad2(mm)}</button>
                            ))}
                        </div>
                    </div>
                    <div className="hc-time-ampm">
                        <button type="button" className={`hc-ampm-btn ${ampm === 'AM' ? 'active' : ''}`} onClick={() => commit(h12, m, 'AM')}>AM</button>
                        <button type="button" className={`hc-ampm-btn ${ampm === 'PM' ? 'active' : ''}`} onClick={() => commit(h12, m, 'PM')}>PM</button>
                    </div>
                </div>
            )}
        </div>
    );
};

const HcDateTimePicker = ({ value, onChange }) => {
    const [datePart, timePart] = (value || '').split('T');
    const setDatePart = (d) => onChange(`${d}T${timePart || '00:00'}`);
    const setTimePart = (t) => onChange(`${datePart || formatISODate(new Date())}T${t}`);
    return (
        <div className="hc-dt-row">
            <HcDatePicker value={datePart} onChange={setDatePart} />
            <HcTimePicker value={timePart} onChange={setTimePart} />
        </div>
    );
};

const QuestionSettingsCard = ({ q, idx, updateQuestion, removeQuestion, allQuestions, formData, formErrors = {}, errorPrefix = 'custom' }) => {
    const pillStyle = (active) => ({
        padding: '6px 12px',
        borderRadius: '100px',
        fontSize: '12px',
        fontWeight: 'bold',
        cursor: 'pointer',
        border: active ? '1.5px solid var(--host-brown-primary)' : '1.5px solid rgba(0,0,0,0.1)',
        background: active ? 'rgba(139, 90, 43, 0.1)' : 'transparent',
        color: active ? 'var(--host-brown-primary)' : 'rgba(0,0,0,0.4)',
        transition: 'all 0.2s ease'
    });

    return (
        <div style={{background: 'rgba(255,255,255,0.6)', padding: '24px', borderRadius: '16px', border: '1px solid rgba(0,0,0,0.05)', display: 'flex', flexDirection: 'column', gap: '16px'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <h4 style={{margin: 0, fontSize: '16px'}}>Question {idx + 1}</h4>
                <button type="button" onClick={() => removeQuestion(q.id)} style={{background: 'none', border: 'none', color: '#E05252', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold'}}>Remove</button>
            </div>
            <div className="grid-3-col">
                <div>
                    <label className="input-label">Question Text <span className="required-indicator">*</span></label>
                    <input 
                        id={`input-${errorPrefix}_q_text_${q.id}`}
                        type="text" 
                        className={`input-field ${formErrors[`${errorPrefix}_q_text_${q.id}`] ? 'input-error' : ''}`} 
                        value={q.text || ''} 
                        onChange={(e) => updateQuestion(q.id, 'text', e.target.value)} 
                        placeholder="e.g. What is your T-shirt size?" 
                    />
                    {formErrors[`${errorPrefix}_q_text_${q.id}`] && (
                        <div className="inline-error">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                            <span>{formErrors[`${errorPrefix}_q_text_${q.id}`]}</span>
                        </div>
                    )}
                </div>
                <div>
                    <label className="input-label">Answer Type <span className="required-indicator">*</span></label>
                    <SmoothSelect
                        id={`input-${errorPrefix}_q_type_${q.id}`}
                        className={formErrors[`${errorPrefix}_q_type_${q.id}`] ? 'input-error' : ''}
                        value={q.type || 'text'}
                        onChange={(val) => updateQuestion(q.id, 'type', val)}
                        options={[
                            { value: 'text', label: 'Short Text' },
                            { value: 'boolean', label: 'Yes / No' },
                            { value: 'dropdown', label: 'Dropdown (Select One)' },
                            { value: 'multi-select', label: 'Multi-Select (Sub-Events / Checkboxes)' },
                            { value: 'file', label: 'File Upload (JPG/PNG - Max 2MB)' },
                            { value: 'rating', label: 'Rating (1 to 5 Stars)' },
                        ]}
                    />
                    {formErrors[`${errorPrefix}_q_type_${q.id}`] && (
                        <div className="inline-error">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                            <span>{formErrors[`${errorPrefix}_q_type_${q.id}`]}</span>
                        </div>
                    )}
                </div>
                <div>
                    <label className="input-label">Visibility</label>
                    <div className="visibility-multi-select" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                        {/* Standard Options */}
                        <div 
                            className={`vis-pill ${(!q.visibleFor || q.visibleFor === 'all') ? 'active' : ''}`}
                            onClick={() => updateQuestion(q.id, 'visibleFor', 'all')}
                            style={pillStyle(!q.visibleFor || q.visibleFor === 'all')}
                        >
                            Everyone
                        </div>
                        <div 
                            className={`vis-pill ${(Array.isArray(q.visibleFor) ? q.visibleFor.includes('standard') : q.visibleFor === 'standard') ? 'active' : ''}`}
                            onClick={() => {
                                let current = Array.isArray(q.visibleFor) ? q.visibleFor : (q.visibleFor === 'all' ? [] : [q.visibleFor]);
                                if (current.includes('standard')) {
                                    current = current.filter(id => id !== 'standard');
                                } else {
                                    current = [...current, 'standard'];
                                }
                                updateQuestion(q.id, 'visibleFor', current.length === 0 ? 'all' : current);
                            }}
                            style={pillStyle(Array.isArray(q.visibleFor) ? q.visibleFor.includes('standard') : q.visibleFor === 'standard')}
                        >
                            Standard
                        </div>
                        {/* Membership Options */}
                        {formData.membershipPricing?.map(m => {
                            const isActive = Array.isArray(q.visibleFor) ? q.visibleFor.includes(m.id) : q.visibleFor === m.id;
                            return (
                                <div 
                                    key={m.id}
                                    className={`vis-pill ${isActive ? 'active' : ''}`}
                                    onClick={() => {
                                        let current = Array.isArray(q.visibleFor) ? q.visibleFor : (q.visibleFor === 'all' ? [] : [q.visibleFor]);
                                        if (current.includes(m.id)) {
                                            current = current.filter(id => id !== m.id);
                                        } else {
                                            current = [...current, m.id];
                                        }
                                        updateQuestion(q.id, 'visibleFor', current.length === 0 ? 'all' : current);
                                    }}
                                    style={pillStyle(isActive)}
                                >
                                    {m.label}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
            
            <div style={{display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px', background: 'rgba(139, 90, 43, 0.03)', borderRadius: '12px', border: '1px solid rgba(139, 90, 43, 0.1)'}}>
                <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--host-brown-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2z"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2z"/></svg>
                    <span style={{fontSize: '13px', fontWeight: 'bold', color: 'var(--host-brown-primary)'}}>Smart Logic</span>
                    <div style={{height: '1px', flex: 1, background: 'rgba(139, 90, 43, 0.1)'}}></div>
                </div>
                <div className="grid-2-col">
                    <div>
                        <label className="input-label" style={{fontSize: '12px'}}>Depends On (Question)</label>
                        <SmoothSelect
                            className="compact"
                            value={q.dependsOn || ''}
                            onChange={(val) => updateQuestion(q.id, 'dependsOn', val)}
                            options={[
                                { value: '', label: '(None - Always Visible)' },
                                ...(allQuestions || [])
                                    .filter(parent => parent.id !== q.id)
                                    .map(parent => ({ value: parent.id, label: parent.text || `Question ${parent.id.substring(0, 4)}` })),
                            ]}
                        />
                    </div>
                    <div>
                        <label className="input-label" style={{fontSize: '12px'}}>Show if answer is... {q.dependsOn && <span className="required-indicator">*</span>}</label>
                        <input 
                            id={`input-${errorPrefix}_q_trigger_${q.id}`}
                            type="text" 
                            className={`input-field ${formErrors[`${errorPrefix}_q_trigger_${q.id}`] ? 'input-error' : ''}`} 
                            style={{fontSize: '13px', padding: '10px'}} 
                            value={q.triggerValue || ''} 
                            onChange={(e) => updateQuestion(q.id, 'triggerValue', e.target.value)} 
                            placeholder="e.g. Girl" 
                        />
                        {formErrors[`${errorPrefix}_q_trigger_${q.id}`] && (
                            <div className="inline-error">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                                <span>{formErrors[`${errorPrefix}_q_trigger_${q.id}`]}</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {(q.type === 'dropdown' || q.type === 'multi-select') && (
                <div id={`input-${errorPrefix}_q_options_${q.id}`} style={{display: 'flex', flexDirection: 'column', gap: '16px', background: 'rgba(255,255,255,0.4)', padding: '16px', borderRadius: '12px', border: formErrors[`${errorPrefix}_q_options_${q.id}`] ? '1.5px solid #E05252' : '1px solid rgba(0,0,0,0.05)'}}>
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                        <label className="input-label" style={{margin: 0}}>{q.type === 'multi-select' ? 'Sub-Events List' : 'Dropdown Options'} <span className="required-indicator">*</span></label>
                        <button 
                            type="button"
                            onClick={() => {
                                const next = [...(q.optionsWithPricing || [])];
                                next.push({ label: '', price: 0 });
                                updateQuestion(q.id, 'optionsWithPricing', next);
                                updateQuestion(q.id, 'options', next.map(o => o.label).join(', '));
                            }}
                            style={{background: 'var(--host-brown-primary)', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '6px', fontSize: '11px', cursor: 'pointer', fontWeight: 'bold'}}
                        >
                            + Add Option
                        </button>
                    </div>

                    {formErrors[`${errorPrefix}_q_options_${q.id}`] && (
                        <div className="inline-error">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                            <span>{formErrors[`${errorPrefix}_q_options_${q.id}`]}</span>
                        </div>
                    )}

                    <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
                        {(q.optionsWithPricing || []).map((opt, oIdx) => (
                            <div key={oIdx} style={{display: 'grid', gridTemplateColumns: formData.isPaidEvent ? '1fr 100px 30px' : '1fr 30px', gap: '12px', alignItems: 'center'}}>
                                <input 
                                    type="text" 
                                    className="input-field" 
                                    style={{padding: '8px 16px', fontSize: '13px'}} 
                                    placeholder="e.g. Workshop A" 
                                    value={opt.label} 
                                    onChange={(e) => {
                                        const next = [...(q.optionsWithPricing || [])];
                                        next[oIdx].label = e.target.value;
                                        updateQuestion(q.id, 'optionsWithPricing', next);
                                        updateQuestion(q.id, 'options', next.map(o => o.label).join(', '));
                                    }} 
                                />
                                {formData.isPaidEvent && (
                                    <input 
                                        type="number" 
                                        className="input-field" 
                                        style={{padding: '8px 12px', fontSize: '13px'}} 
                                        placeholder="₹ 0" 
                                        value={opt.price} 
                                        onChange={(e) => {
                                            const next = [...(q.optionsWithPricing || [])];
                                            next[oIdx].price = e.target.value;
                                            updateQuestion(q.id, 'optionsWithPricing', next);
                                        }} 
                                    />
                                )}
                                <button 
                                    type="button"
                                    onClick={() => {
                                        const next = (q.optionsWithPricing || []).filter((_, i) => i !== oIdx);
                                        updateQuestion(q.id, 'optionsWithPricing', next);
                                        updateQuestion(q.id, 'options', next.map(o => o.label).join(', '));
                                    }}
                                    style={{background: 'none', border: 'none', color: '#E05252', cursor: 'pointer', fontSize: '16px'}}
                                >
                                    ×
                                </button>
                            </div>
                        ))}
                        {(q.optionsWithPricing?.length === 0 || !q.optionsWithPricing) && (
                            <p style={{fontSize: '12px', color: 'var(--host-text-muted)', textAlign: 'center', margin: '10px 0'}}>Click "Add Option" to create your {q.type === 'multi-select' ? 'sub-events' : 'options'}.</p>
                        )}
                    </div>
                </div>
            )}
            
            <div style={{display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px'}}>
                <label className="hc-switch"><input type="checkbox" checked={!!q.required} onChange={(e) => updateQuestion(q.id, 'required', e.target.checked)} /><span className="hc-slider"></span></label>
                <span style={{fontSize: '14px', fontWeight: '600'}}>Required field</span>
            </div>
        </div>
    );
};

const HostCreate = () => {
    const navigate = useNavigate();
    const { eventId } = useParams();
    const { handleBack } = useSmartBack();

    const pillStyle = (active) => ({
        padding: '6px 12px',
        borderRadius: '100px',
        fontSize: '12px',
        fontWeight: 'bold',
        cursor: 'pointer',
        border: active ? '1.5px solid var(--host-brown-primary)' : '1.5px solid rgba(0,0,0,0.1)',
        background: active ? 'rgba(139, 90, 43, 0.1)' : 'transparent',
        color: active ? 'var(--host-brown-primary)' : 'rgba(0,0,0,0.4)',
        transition: 'all 0.2s ease'
    });

    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [uploadingPoster, setUploadingPoster] = useState(false);
    const [uploadingLogo, setUploadingLogo] = useState(false);
    const [uploadingSchedulePdf, setUploadingSchedulePdf] = useState(false);
    const [uploadSuccessPoster, setUploadSuccessPoster] = useState(false);
    const [uploadSuccessLogo, setUploadSuccessLogo] = useState(false);
    const [toast, setToast] = useState(null);

    const showToast = (type, title, message, onConfirm, showCancel) => {
        setToast({ type, title, message, onConfirm, showCancel });
    };
    const closeToast = () => setToast(null);
    const confirmToast = () => {
        const action = toast?.onConfirm;
        setToast(null);
        if (action) action();
    };
    const initialFormState = {
        // Step 1: Basics
        isFest: false,
        festPricingModel: 'per_event', // 'all_access' (Single Pass for Whole Fest) vs 'per_event' (Charge each event separately)
        festType: 'institution', // For Fest Mode (two-tier fest system)
        visibility: 'public',
        isFeatured: false,
        title: '',
        description: '',
        specialNote: '',
        subEventIds: [],
        subEventLimit: 'multiple',
        enableDirectRegistration: true,
        requiresApprovalForSubEvents: true,
        parentEventId: '',
        registrationType: 'individual',
        teamSizeMin: 1,
        teamSizeMax: 4,
        category: 'General',
        prizePool: '',
        prizes: [],
        // Starts empty — admins add real items one by one via "+ Add Item".
        // (Previously pre-filled with sample Registration/Opening/Hackathon
        // rows, which silently got saved as real schedule data on every event.)
        schedule: [],
        schedulePdfUrl: '',
        posterUrl: '',
        logoUrl: '',
        // Step 2: Details
        startDate: '',
        endDate: '',
        startTime: '',
        endTime: '',
        venue: '',
        capacity: '500',
        registrationDeadline: '',
        // Step 3: Audience
        restrictedToCollege: false,
        selectedDepartments: [],
        selectedYears: [],
        isPaidEvent: false,
        eventFee: '',
        paymentDetails: '',
        // Step 4: Settings
        approvalRequired: false,
        feedbackForm: false,
        seatPicker: false,
        qrScanning: true,
        foodEnabled: false,
        vehicleEnabled: false,
        foodOptions: "Veg, Non-Veg",
        parkingInstructions: "",
        // Step 5: Forms
        customQuestions: [],
        feedbackQuestions: [],
        // Dynamic Pricing
        membershipPricing: [],
        coupons: [],
        standardTicketLabel: 'Standard Public',
        enableStandardTicket: true,
        googleMapsLink: '',
        isOnline: false,
        meetingLink: '',
        whatsappGroup: '',
        contactPersons: [
            { name: '', phone: '', email: '' },
            { name: '', phone: '', email: '' }
        ]
    };

    const [formData, setFormData] = useState(initialFormState);
    const [originalTitle, setOriginalTitle] = useState('');
    const [showPrizeErrors, setShowPrizeErrors] = useState(false);
    const [formErrors, setFormErrors] = useState({});
    const [originalStartTimeISO, setOriginalStartTimeISO] = useState(null);


    const [hostEvents, setHostEvents] = useState([]);
    const [availableFests, setAvailableFests] = useState([]);
    const [isSuperAdmin, setIsSuperAdmin] = useState(false);
    const [isFestDoc, setIsFestDoc] = useState(false);

    useEffect(() => {
        let unsubscribeAuth;
        
        const init = async (user) => {
            if (!user) return;
            
            try {
                // 1. Fetch user document to get accurate role and college
                const userDoc = await getDoc(doc(db, "users", user.uid));
                const dbUser = userDoc.exists() ? userDoc.data() : {};
                const userRole = dbUser.role || "user";
                const currentUserCollege = dbUser.institute || dbUser.college || dbUser.institute_name || dbUser.university || "";
                
                if (userRole === 'superadmin' || userRole === 'master') {
                    setIsSuperAdmin(true);
                }

                // 2. Fetch Fests
                const festsSnap = await getDocs(collection(db, "fests"));
                const allFests = festsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

                const filteredFests = allFests.filter(fest => {
                    // Always show if they own it or are delegated
                    if (fest.hostUid === user.uid) return true;
                    if (fest.admins && fest.admins.includes(user.uid)) return true;
                    
                    const isGlobalFest = !fest.college || fest.college === '' || fest.college.toLowerCase() === 'hubverse';

                    // Institution fests
                    if (fest.type === 'institution' || !fest.type) {
                        if (isGlobalFest || !currentUserCollege) return true;
                        return fest.college === currentUserCollege;
                    }
                    
                    // Admin fests (Container for sub-events)
                    if (fest.type === 'admin') {
                        if (isGlobalFest || !currentUserCollege || fest.college === currentUserCollege) {
                            return true;
                        }
                    }
                    return false;
                });
                setAvailableFests(filteredFests);

                // 3. Fetch Host Events
                const q = query(collection(db, "events"), where("hostUid", "==", user.uid));
                const hostEventsSnap = await getDocs(q);
                setHostEvents(hostEventsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));

                // 4. Load Event for Edit if needed
                if (eventId) {
                    let docSnap = await getDoc(doc(db, "events", eventId));
                    let isFest = false;
                    
                    if (!docSnap.exists()) {
                        docSnap = await getDoc(doc(db, "fests", eventId));
                        isFest = docSnap.exists();
                    }
                    setIsFestDoc(isFest);

                    if (docSnap.exists()) {
                        const data = docSnap.data();
                        const normalizedIsFeatured = data.isFeatured === true || data.featured === true || data.is_featured === true;
                        let normalizedPrizes = (data.prizes || []).map(p => {
                            let cash = p.cash || '';
                            let rewards = p.rewards || '';
                            if (!cash && !rewards && (p.amount || p.amt)) {
                                const amtStr = String(p.amount || p.amt);
                                const parts = amtStr.split('+').map(s => s.trim());
                                const firstPartNum = parts[0].replace(/[^0-9]/g, '');
                                if (firstPartNum) {
                                    cash = firstPartNum;
                                    if (parts.length > 1) {
                                        rewards = parts.slice(1).join(' + ');
                                    }
                                } else {
                                    rewards = amtStr;
                                }
                            }
                            const numericStr = String(cash || '').replace(/[^0-9]/g, '');
                            const formattedCash = numericStr ? `₹${Number(numericStr).toLocaleString('en-IN')}` : '';
                            const rewardsStr = rewards ? rewards.trim() : '';
                            const computedAmount = formattedCash + (formattedCash && rewardsStr ? ' + ' : '') + rewardsStr;
                            return { ...p, cash: numericStr, rewards: rewardsStr, label: p.label || p.lbl || '', amount: computedAmount || p.amount || p.amt || '', touched: {} };
                        });
                        if ((!normalizedPrizes || normalizedPrizes.length === 0) && typeof data.prizePool === 'string' && data.prizePool.trim().length > 0) {
                            const rawPool = data.prizePool.trim();
                            const numMatch = rawPool.replace(/[^0-9]/g, '');
                            const rewardsMatch = numMatch ? rawPool.replace(/^[^+]+\+?\s*/, '').trim() : rawPool;
                            const formattedCash = numMatch ? `₹${Number(numMatch).toLocaleString('en-IN')}` : '';
                            normalizedPrizes = [{ 
                                label: '1st Prize', 
                                cash: numMatch || '', 
                                rewards: rewardsMatch !== `₹${numMatch}` && rewardsMatch !== numMatch ? rewardsMatch : '',
                                amount: rawPool,
                                touched: {}
                            }];
                        }
                        
                        // If it's a fest, ensure fest flags and pricing model are correctly restored
                        let festOverrides = {};
                        if (isFest) {
                            const festModel = data.festPricingModel || (data.enableDirectRegistration ? 'all_access' : 'per_event');
                            festOverrides = {
                                isFest: true,
                                festPricingModel: festModel,
                                enableDirectRegistration: festModel === 'all_access',
                                festType: data.type === 'institution' ? 'institution' : 'admin'
                            };
                        } else {
                            festOverrides = {
                                isFest: false,
                                enableDirectRegistration: data.enableDirectRegistration !== false
                            };
                        }
                        
                        const normalizedApprovalRequired = data.approvalRequired !== undefined 
                            ? Boolean(data.approvalRequired) 
                            : Boolean(data.requiresApproval || data.approval_required);

                        const normalizedQrScanning = data.qrScanning !== undefined 
                            ? Boolean(data.qrScanning) 
                            : (data.qrScanningEnabled !== undefined ? Boolean(data.qrScanningEnabled) : true);

                        const normalizedFeedbackForm = data.feedbackForm !== undefined
                            ? Boolean(data.feedbackForm)
                            : Boolean(data.feedbackEnabled || data.feedbackOpen);

                        const normalizedSeatPicker = data.seatPicker !== undefined
                            ? Boolean(data.seatPicker)
                            : Boolean(data.seatPickerEnabled);

                        const normalizedFoodEnabled = data.foodEnabled !== undefined
                            ? Boolean(data.foodEnabled)
                            : Boolean(data.foodCoupons || data.food_enabled);

                        const normalizedVehicleEnabled = data.vehicleEnabled !== undefined
                            ? Boolean(data.vehicleEnabled)
                            : Boolean(data.parkingEnabled || data.vehicle_enabled);

                        setFormData({ 
                            ...initialFormState, 
                            ...data, 
                            specialNote: data.specialNote || data.special_note || '',
                            isFeatured: normalizedIsFeatured, 
                            prizes: normalizedPrizes, 
                            approvalRequired: normalizedApprovalRequired,
                            qrScanning: normalizedQrScanning,
                            qrScanningEnabled: normalizedQrScanning,
                            feedbackForm: normalizedFeedbackForm,
                            seatPicker: normalizedSeatPicker,
                            foodEnabled: normalizedFoodEnabled,
                            vehicleEnabled: normalizedVehicleEnabled,
                            ...festOverrides 
                        });
                        setOriginalTitle(data.title || '');
                        setOriginalStartTimeISO(data.start_time || null);
                    }
                } else {
                    setFormData(initialFormState);
                }
            } catch (err) {
                console.error("Initialization error:", err);
            } finally {
                setLoading(false);
            }
        };

        unsubscribeAuth = onAuthStateChanged(auth, (user) => {
            if (user) {
                init(user);
            } else {
                setLoading(false);
            }
        });

        return () => {
            if (unsubscribeAuth) unsubscribeAuth();
        };
    }, [eventId]);

    const categories = [
        "General", "Hackathon", "Seminar", "Workshop", "Coding Contest", "Tech Talk", "Conference"
    ];

    const departments = [
        "CSE", "ECE", "EEE", "IT", "MECH", "CIVIL", "AE", "EIE", "CSBS", "CSM", "CSD", "CSC", "CSO", "RAI", "AIDS", "AIML", "BIO-TECH", "MBA", "MNA"
    ];

    const years = ["Year 1", "Year 2", "Year 3", "Year 4"];

    const clearFieldError = (fieldName) => {
        if (formErrors[fieldName]) {
            setFormErrors(prev => {
                const next = { ...prev };
                delete next[fieldName];
                return next;
            });
        }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        clearFieldError(name);
    };

    const handleToggle = (field) => {
        setFormData(prev => ({ ...prev, [field]: !prev[field] }));
        clearFieldError(field);
    };

    const handleSelect = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
        clearFieldError(field);
    };

    const togglePill = (field, value) => {
        setFormData(prev => {
            const current = prev[field];
            const updated = current.includes(value) 
                ? current.filter(item => item !== value)
                : [...current, value];
            return { ...prev, [field]: updated };
        });
        clearFieldError(field);
    };

    const handleScheduleChange = (index, field, value) => {
        const newSchedule = [...formData.schedule];
        newSchedule[index][field] = value;
        setFormData(prev => ({ ...prev, schedule: newSchedule }));
        clearFieldError(`schedule_${field}_${index}`);
    };

    const addScheduleItem = () => {
        setFormData(prev => ({
            ...prev,
            schedule: [...(prev.schedule || []), { label: '', time: '' }]
        }));
    };

    const removeScheduleItem = (index) => {
        setFormData(prev => ({
            ...prev,
            schedule: prev.schedule.filter((_, i) => i !== index)
        }));
    };

    const handlePrizeFieldChange = (index, field, value) => {
        const newPrizes = [...(formData.prizes || [])];
        const item = { ...newPrizes[index], [field]: value };
        
        const numericStr = (item.cash || '').toString().replace(/[^0-9]/g, '');
        const formattedCash = numericStr ? `₹${Number(numericStr).toLocaleString('en-IN')}` : '';
        const rewardsStr = item.rewards ? item.rewards.trim() : '';
        item.amount = formattedCash + (formattedCash && rewardsStr ? ' + ' : '') + rewardsStr;
        
        newPrizes[index] = item;
        const summaryStr = newPrizes.map(p => p.amount || p.amt || '').filter(Boolean).join(' + ');
        setFormData(prev => ({ ...prev, prizes: newPrizes, prizePool: summaryStr }));
        clearFieldError(`prize_${field}_${item.id || index}`);
    };

    const handlePrizeCashChange = (index, rawValue) => {
        const numericStr = String(rawValue || '').replace(/[^0-9]/g, '');
        const newPrizes = [...(formData.prizes || [])];
        const item = { ...newPrizes[index], cash: numericStr };
        
        const formattedCash = numericStr ? `₹${Number(numericStr).toLocaleString('en-IN')}` : '';
        const rewardsStr = item.rewards ? item.rewards.trim() : '';
        item.amount = formattedCash + (formattedCash && rewardsStr ? ' + ' : '') + rewardsStr;
        
        newPrizes[index] = item;
        const summaryStr = newPrizes.map(p => p.amount || p.amt || '').filter(Boolean).join(' + ');
        setFormData(prev => ({ ...prev, prizes: newPrizes, prizePool: summaryStr }));
        clearFieldError(`prize_cash_${item.id || index}`);
    };

    const handlePrizeBlur = (index, field) => {
        const newPrizes = [...(formData.prizes || [])];
        if (!newPrizes[index]) return;
        newPrizes[index] = {
            ...newPrizes[index],
            touched: { ...(newPrizes[index].touched || {}), [field]: true }
        };
        setFormData(prev => ({ ...prev, prizes: newPrizes }));
    };

    const addPrizeItem = () => {
        setFormData(prev => {
            const currentPrizes = prev.prizes || [];
            const defaultLabels = ['1st Prize', '2nd Prize', '3rd Prize'];
            const nextLabel = defaultLabels[currentPrizes.length] || `Prize #${currentPrizes.length + 1}`;
            const newPrizes = [...currentPrizes, { label: nextLabel, cash: '', rewards: '', amount: '', touched: {} }];
            return {
                ...prev,
                prizes: newPrizes
            };
        });
    };

    const removePrizeItem = (index) => {
        setFormData(prev => {
            const newPrizes = (prev.prizes || []).filter((_, i) => i !== index);
            const summaryStr = newPrizes.map(p => p.amount || p.amt || '').filter(Boolean).join(' + ');
            return {
                ...prev,
                prizes: newPrizes,
                prizePool: summaryStr
            };
        });
    };

    const addCustomQuestion = () => {
        setFormData(prev => ({
            ...prev,
            customQuestions: [...prev.customQuestions, { 
                id: Date.now().toString(), 
                text: '', 
                type: 'text', 
                options: '', 
                visibleFor: 'all', 
                required: false,
                dependsOn: '',      // New field for smart logic
                triggerValue: '',   // New field for smart logic
                optionsWithPricing: [] // New field for Phase 2 dynamic pricing
            }]
        }));
    };

    const updateCustomQuestion = (id, field, value) => {
        setFormData(prev => ({
            ...prev,
            customQuestions: prev.customQuestions.map(q => 
                q.id === id ? { ...q, [field]: value } : q
            )
        }));
        clearFieldError(`custom_q_${field}_${id}`);
    };

    const removeCustomQuestion = (id) => {
        setFormData(prev => ({
            ...prev,
            customQuestions: prev.customQuestions.filter(q => q.id !== id)
        }));
    };

    const addFeedbackQuestion = (question) => {
        setFormData(prev => ({
            ...prev,
            feedbackQuestions: [...(prev.feedbackQuestions || []), question]
        }));
    };

    const removeFeedbackQuestion = (id) => {
        setFormData(prev => ({
            ...prev,
            feedbackQuestions: (prev.feedbackQuestions || []).filter(q => q.id !== id)
        }));
    };

    const updateFeedbackQuestion = (id, field, value) => {
        setFormData(prev => ({
            ...prev,
            feedbackQuestions: (prev.feedbackQuestions || []).map(q => 
                q.id === id ? { ...q, [field]: value } : q
            )
        }));
        clearFieldError(`feedback_q_${field}_${id}`);
    };

    // ── Add Question modal (Step 5) ──
    // audience: 'member' | 'feedback' — which card triggered the modal
    const [questionModal, setQuestionModal] = useState(null);
    const [modalQType, setModalQType] = useState('text');
    const [modalQText, setModalQText] = useState('');

    const openQuestionModal = (audience) => {
        setModalQType('text');
        setModalQText('');
        setQuestionModal({ audience });
    };

    const closeQuestionModal = () => setQuestionModal(null);

    const confirmAddQuestion = () => {
        if (!modalQText.trim()) return;
        const question = {
            id: Date.now().toString(),
            text: modalQText.trim(),
            type: modalQType === 'text' ? 'text' : (modalQType === 'multiple-choice' ? 'dropdown' : 'rating'),
            options: '',
            visibleFor: 'all',
            required: false,
            dependsOn: '',
            triggerValue: '',
            optionsWithPricing: []
        };
        if (questionModal.audience === 'member') {
            setFormData(prev => ({ ...prev, customQuestions: [...prev.customQuestions, question] }));
        } else {
            addFeedbackQuestion(question);
        }
        closeQuestionModal();
    };

    const addMembershipPrice = () => {
        setFormData(prev => ({
            ...prev,
            membershipPricing: [
                ...(prev.membershipPricing || []),
                { id: Date.now().toString(), label: '', price: '', verificationQuestion: '', minTeamSize: 1, maxTeamSize: 4 }
            ]
        }));
    };

    const updateMembershipPrice = (id, field, value) => {
        setFormData(prev => ({
            ...prev,
            membershipPricing: prev.membershipPricing.map(m => 
                m.id === id ? { ...m, [field]: value } : m
            )
        }));
        clearFieldError(`membership_${field}_${id}`);
    };

    const removeMembershipPrice = (id) => {
        setFormData(prev => ({
            ...prev,
            membershipPricing: prev.membershipPricing.filter(m => m.id !== id)
        }));
    };

    const addCoupon = () => {
        setFormData(prev => ({
            ...prev,
            coupons: [
                ...(prev.coupons || []),
                { id: Date.now().toString(), code: '', discountType: 'percentage', discountValue: 100, maxUses: 10, usesCount: 0, active: true }
            ]
        }));
    };

    const updateCoupon = (id, field, value) => {
        setFormData(prev => ({
            ...prev,
            coupons: (prev.coupons || []).map(c => 
                c.id === id ? { ...c, [field]: value } : c
            )
        }));
        clearFieldError(`coupon_${field === 'discountValue' ? 'value' : field}_${id}`);
    };

    const removeCoupon = (id) => {
        setFormData(prev => ({
            ...prev,
            coupons: (prev.coupons || []).filter(c => c.id !== id)
        }));
    };

    const createAuditLog = async (action, details) => {
        try {
            const currentUser = auth.currentUser;
            await addDoc(collection(db, "audit_logs"), {
                action,
                details,
                college: (() => { const u = JSON.parse(localStorage.getItem('user') || '{}'); return u.institute || u.college || u.institute_name || u.university || ''; })(),
                performed_by: {
                    uid: currentUser?.uid,
                    email: currentUser?.email,
                    name: currentUser?.displayName || "Event Host"
                },
                timestamp: serverTimestamp()
            });
        } catch (err) {
            console.error("Audit log failed:", err);
        }
    };

    const handleDeleteEvent = async () => {
        showToast('error', 'Delete Event', 'This will permanently delete this event and all its registrations. Are you absolutely certain?', async () => {
            if (!eventId) return;
            setLoading(true);
            try {
                const title = formData.title;
                const collectionName = isFestDoc || formData.type === 'fest' ? 'fests' : 'events';
                await deleteDoc(doc(db, collectionName, eventId));
                try {
                    await createAuditLog("EVENT_DELETED", `Host deleted ${collectionName === 'fests' ? 'fest' : 'event'}: ${title} (${eventId})`);
                } catch (auditErr) {
                    console.warn("Audit log creation failed, continuing:", auditErr);
                }
                handleBack();
            } catch (error) {
                console.error("Deletion Failure:", error);
                showToast('error', 'Permission Denied', 'Delete failed. Please check your permissions.');
            } finally {
                setLoading(false);
            }
        }, true);
    };

    const handleFileUpload = async (e, field) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        try {
            UploadService.validateImage(file);
            
            if (field === 'posterUrl') {
                setUploadingPoster(true);
                setUploadSuccessPoster(false);
            } else if (field === 'logoUrl') {
                setUploadingLogo(true);
                setUploadSuccessLogo(false);
            }

            const folder = field === 'logoUrl' ? 'logos' : 'posters';
            const url = await UploadService.uploadImage(file, folder);
            setFormData(prev => ({ ...prev, [field]: url }));
            
            if (field === 'posterUrl') {
                setUploadSuccessPoster(true);
                setTimeout(() => setUploadSuccessPoster(false), 4500);
            } else if (field === 'logoUrl') {
                setUploadSuccessLogo(true);
                setTimeout(() => setUploadSuccessLogo(false), 4500);
            }
        } catch (error) {
            showToast('error', 'Upload Failed', error.message);
        } finally {
            if (field === 'posterUrl') setUploadingPoster(false);
            if (field === 'logoUrl') setUploadingLogo(false);
        }
    };

    const handleSchedulePdfUpload = async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        
        if (file.type !== 'application/pdf') {
            showToast('error', 'Invalid File', 'Please upload a valid PDF document for the schedule.');
            return;
        }
        
        try {
            setUploadingSchedulePdf(true);
            const url = await UploadService.uploadReceipt(file, 'schedules');
            setFormData(prev => ({ ...prev, schedulePdfUrl: url }));
        } catch (error) {
            showToast('error', 'Upload Failed', error.message);
        } finally {
            setUploadingSchedulePdf(false);
        }
    };

    const InlineError = ({ message }) => (
        <div className="inline-error">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span>{message}</span>
        </div>
    );

    const focusFirstError = (errorsObj, targetStep, currentStep, setStepFunc) => {
        const errorKeys = Object.keys(errorsObj);
        if (errorKeys.length === 0) return;
        
        const scrollAndFocus = () => {
            const firstKey = errorKeys[0];
            const el = document.getElementById(`input-${firstKey}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                if (typeof el.focus === 'function') el.focus();
            } else {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        };

        if (targetStep !== undefined && targetStep !== null && targetStep !== currentStep) {
            setStepFunc(targetStep);
            setTimeout(scrollAndFocus, 180);
        } else {
            setTimeout(scrollAndFocus, 60);
        }
    };

    const getStepErrors = (stepNum, data) => {
        const errs = {};
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const phoneRegex = /^[0-9]{10}$/;

        switch (stepNum) {
            case 1: {
                if (!data.title?.trim()) {
                    errs.title = 'Event name is required.';
                }
                if (!data.description?.trim()) {
                    errs.description = 'Event description is required.';
                }
                if (!data.category?.trim()) {
                    errs.category = 'Please select an event category.';
                }
                
                if (data.registrationType === 'team') {
                    if (Number(data.teamSizeMin) > Number(data.teamSizeMax)) {
                        errs.teamSizeMin = 'Minimum team size cannot be greater than maximum team size.';
                    }
                }

                if (data.prizes?.length > 0) {
                    data.prizes.forEach((p, idx) => {
                        const keyId = p.id || idx;
                        if (!p.label?.trim()) {
                            errs[`prize_label_${keyId}`] = 'Prize name is required.';
                        }
                        if (!String(p.cash !== undefined && p.cash !== null ? p.cash : '').trim() || Number(p.cash) < 0) {
                            errs[`prize_cash_${keyId}`] = 'Prize amount is required.';
                        }
                    });
                }
                if (data.schedule?.length > 0) {
                    data.schedule.forEach((s, idx) => {
                        if (!s.label?.trim() && !s.title?.trim()) {
                            errs[`schedule_label_${idx}`] = 'Activity title is required.';
                        }
                        if (!s.time?.trim()) {
                            errs[`schedule_time_${idx}`] = 'Activity time is required.';
                        }
                    });
                }
                break;
            }
            case 2: {
                if (data.startDate && data.startTime) {
                    const startISO = new Date(`${data.startDate} ${data.startTime}`).toISOString();
                    const isPast = new Date(startISO) < new Date();
                    const timeChanged = !originalStartTimeISO || startISO !== originalStartTimeISO;
                    
                    if (isPast && (!eventId || timeChanged)) {
                        errs.startDate = 'Event date and time must be in the future.';
                        errs.startTime = 'Event date and time must be in the future.';
                    }
                }
                
                if (!data.startDate) {
                    errs.startDate = errs.startDate || 'Start date is required.';
                }
                if (!data.endDate) {
                    errs.endDate = 'End date is required.';
                } else if (data.startDate && new Date(data.endDate) < new Date(data.startDate)) {
                    errs.endDate = 'End date cannot be earlier than start date.';
                }
                if (!data.startTime) {
                    errs.startTime = errs.startTime || 'Start time is required.';
                }
                if (!data.endTime) {
                    errs.endTime = 'End time is required.';
                } else if (data.startDate && data.endDate && data.startDate === data.endDate && data.startTime && data.endTime) {
                    const sDate = new Date(`${data.startDate}T${data.startTime}`);
                    const eDate = new Date(`${data.endDate}T${data.endTime}`);
                    if (eDate <= sDate) {
                        errs.endTime = 'End time cannot be earlier than or equal to start time on the same day.';
                    }
                }
                if (data.registrationDeadline && data.startDate && data.startTime) {
                    const startFull = new Date(`${data.startDate}T${data.startTime}`);
                    const deadlineFull = new Date(data.registrationDeadline);
                    if (deadlineFull > startFull) {
                        errs.registrationDeadline = 'Registration deadline must be on or before event start time.';
                    }
                }
                if (!data.isOnline && !data.venue?.trim()) {
                    errs.venue = 'Venue is required for offline events.';
                }
                break;
            }
            case 3: {
                if (data.isPaidEvent && data.enableStandardTicket) {
                    if (!data.standardTicketLabel?.trim()) {
                        errs.standardTicketLabel = 'Standard ticket name is required.';
                    }
                    if (!String(data.eventFee !== undefined && data.eventFee !== null ? data.eventFee : '').trim() || Number(data.eventFee) <= 0) {
                        errs.eventFee = 'Standard ticket price must be > 0.';
                    }
                }
                if (data.membershipPricing?.length > 0) {
                    data.membershipPricing.forEach(m => {
                        if (!m.label?.trim()) {
                            errs[`membership_label_${m.id}`] = 'Membership category name is required.';
                        }
                        if (!String(m.price !== undefined && m.price !== null ? m.price : '').trim() || Number(m.price) <= 0) {
                            errs[`membership_price_${m.id}`] = 'Membership category price must be > 0.';
                        }
                    });
                }
                if (data.coupons?.length > 0) {
                    data.coupons.forEach(c => {
                        if (!c.code?.trim()) {
                            errs[`coupon_code_${c.id}`] = 'Coupon code is required.';
                        }
                        if (!String(c.discountValue !== undefined && c.discountValue !== null ? c.discountValue : '').trim() || Number(c.discountValue) <= 0) {
                            errs[`coupon_value_${c.id}`] = 'Coupon discount value is required (must be > 0).';
                        }
                    });
                }
                break;
            }
            case 4: {
                const c0 = data.contactPersons?.[0] || {};
                if (!c0.name?.trim()) {
                    errs.contact_name_0 = 'Contact person name is required.';
                }
                if (!c0.phone?.trim()) {
                    errs.contact_phone_0 = 'Contact phone is required.';
                } else if (!phoneRegex.test(c0.phone.trim())) {
                    errs.contact_phone_0 = 'Phone number must be exactly 10 digits.';
                }
                if (!c0.email?.trim()) {
                    errs.contact_email_0 = 'Contact email is required.';
                } else if (!emailRegex.test(c0.email.trim())) {
                    errs.contact_email_0 = 'Please enter a valid email address.';
                }
                const c1 = data.contactPersons?.[1];
                if (c1 && (c1.name?.trim() || c1.phone?.trim() || c1.email?.trim())) {
                    if (c1.phone?.trim() && !phoneRegex.test(c1.phone.trim())) {
                        errs.contact_phone_1 = 'Phone number must be exactly 10 digits.';
                    }
                    if (c1.email?.trim() && !emailRegex.test(c1.email.trim())) {
                        errs.contact_email_1 = 'Please enter a valid email address.';
                    }
                }
                if (data.foodEnabled && !data.foodOptions?.trim()) {
                    errs.foodOptions = 'Please enter available food options or disable food coupons.';
                }
                if (data.vehicleEnabled && !data.parkingInstructions?.trim()) {
                    errs.parkingInstructions = 'Please provide parking instructions or disable parking access.';
                }
                break;
            }
            case 5: {
                if (data.customQuestions?.length > 0) {
                    data.customQuestions.forEach(q => {
                        if (!q.text?.trim()) {
                            errs[`custom_q_text_${q.id}`] = 'This question cannot be empty.';
                        }
                        if (!q.type?.trim()) {
                            errs[`custom_q_type_${q.id}`] = 'Please select an answer type.';
                        }
                        if (q.type === 'dropdown' || q.type === 'multi-select') {
                            if (!(q.optionsWithPricing?.length > 0) || q.optionsWithPricing.some(o => !o.label?.trim())) {
                                errs[`custom_q_options_${q.id}`] = 'Please add at least one valid option.';
                            }
                        }
                        if (q.dependsOn && !q.triggerValue?.trim()) {
                            errs[`custom_q_trigger_${q.id}`] = 'Please specify when to show this question.';
                        }
                    });
                }
                if (data.feedbackQuestions?.length > 0) {
                    data.feedbackQuestions.forEach(q => {
                        if (!q.text?.trim()) {
                            errs[`feedback_q_text_${q.id}`] = 'This question cannot be empty.';
                        }
                        if (!q.type?.trim()) {
                            errs[`feedback_q_type_${q.id}`] = 'Please select an answer type.';
                        }
                        if (q.type === 'dropdown' || q.type === 'multi-select') {
                            if (!(q.optionsWithPricing?.length > 0) || q.optionsWithPricing.some(o => !o.label?.trim())) {
                                errs[`feedback_q_options_${q.id}`] = 'Please add at least one valid option.';
                            }
                        }
                        if (q.dependsOn && !q.triggerValue?.trim()) {
                            errs[`feedback_q_trigger_${q.id}`] = 'Please specify when to show this question.';
                        }
                    });
                }
                break;
            }
            default:
                break;
        }
        return errs;
    };

    const handleSaveDraft = () => {
        const step1Errs = getStepErrors(1, formData);
        const currentStepErrs = getStepErrors(step, formData);
        const combinedErrs = { ...step1Errs, ...currentStepErrs };
        if (Object.keys(combinedErrs).length > 0) {
            setFormErrors(prev => ({ ...prev, ...combinedErrs }));
            const firstErrStep = Object.keys(step1Errs).length > 0 ? 1 : step;
            focusFirstError(combinedErrs, firstErrStep, step, setStep);
            showToast('error', 'Validation Required for Draft', Object.values(combinedErrs)[0] || 'Please complete mandatory fields before saving draft.');
            return;
        }
        console.log("Draft Saved:", formData);
        showToast('success', 'Draft Saved', 'Your event draft has been saved locally.');
    };

    const validateStep = (stepNum) => {
        const stepErrs = getStepErrors(stepNum, formData);
        if (Object.keys(stepErrs).length > 0) {
            setFormErrors(prev => ({ ...prev, ...stepErrs }));
            return { valid: false, message: Object.values(stepErrs)[0], errors: stepErrs };
        }
        return { valid: true };
    };

    const handleNextStep = () => {
        if (step < 5) {
            const result = validateStep(step);
            if (!result.valid) {
                focusFirstError(result.errors, undefined, step, setStep);
                showToast('error', 'Fill Required Fields', result.message || 'Please complete all mandatory fields on this step before continuing.');
                return;
            }
            setStep(prev => prev + 1);
            window.scrollTo(0, 0);
        }
    };

    const handlePrevStep = () => {
        if (step > 1) {
            setStep(prev => prev - 1);
            window.scrollTo(0, 0);
        }
    };

    const handleLaunchEvent = async () => {
        if (loading) return;
        if (!auth.currentUser) {
            showToast('error', 'Not Signed In', 'Auth session missing. Please re-login.');
            return;
        }

        let firstFailedStep = null;
        let allErrors = {};
        for (let s = 1; s <= 5; s++) {
            const stepErrs = getStepErrors(s, formData);
            if (Object.keys(stepErrs).length > 0) {
                if (firstFailedStep === null) firstFailedStep = s;
                allErrors = { ...allErrors, ...stepErrs };
            }
        }

        if (Object.keys(allErrors).length > 0) {
            setFormErrors(allErrors);
            focusFirstError(allErrors, firstFailedStep, step, setStep);
            showToast('error', 'Mandatory Fields Required', Object.values(allErrors)[0] || 'Please complete all required fields across the event creation flow.');
            return;
        }

        setLoading(true);
        try {
            const startISO = formData.startDate && formData.startTime 
                ? new Date(`${formData.startDate} ${formData.startTime}`).toISOString() 
                : null;
                
            // BUG FIX: Prevent creating/updating to a past event
            if (startISO) {
                const isPast = new Date(startISO) < new Date();
                const timeChanged = !originalStartTimeISO || startISO !== originalStartTimeISO;
                
                if (isPast && (!eventId || timeChanged)) {
                    setLoading(false);
                    setFormErrors({ startDate: 'Event date and time must be in the future.', startTime: 'Event date and time must be in the future.' });
                    showToast('error', 'Invalid Date', 'Event date and time must be in the future.');
                    setStep(2);
                    return;
                }
            }
                
            const endISO = formData.endDate && formData.endTime 
                ? new Date(`${formData.endDate} ${formData.endTime}`).toISOString() 
                : startISO;

            const isPaid = formData.isPaidEvent === true;
            const sanitizedCustomQuestions = (formData.customQuestions || []).map(q => ({
                ...q,
                optionsWithPricing: (q.optionsWithPricing || []).map(opt => ({
                    ...opt,
                    price: isPaid ? (opt.price !== undefined ? opt.price : 0) : 0
                }))
            }));
            const sanitizedFeedbackQuestions = (formData.feedbackQuestions || []).map(q => ({
                ...q,
                optionsWithPricing: (q.optionsWithPricing || []).map(opt => ({
                    ...opt,
                    price: isPaid ? (opt.price !== undefined ? opt.price : 0) : 0
                }))
            }));

            const unifiedImage = formData.posterUrl || formData.imageUrl || formData.image || formData.poster || formData.banner_url || "";
            const finalPayload = {
                ...formData,
                specialNote: formData.specialNote || '',
                special_note: formData.specialNote || '',
                isPaidEvent: isPaid,
                customQuestions: sanitizedCustomQuestions,
                feedbackQuestions: sanitizedFeedbackQuestions,
                ...(isPaid ? {} : { price: 0, eventFee: 0, membershipPricing: [] }),
                posterUrl: unifiedImage,
                image: unifiedImage,
                poster: unifiedImage,
                banner_url: unifiedImage,
                venue: formData.venue || formData.location || (formData.isOnline ? "Online" : "Venue TBD"),
                location: formData.venue || formData.location || (formData.isOnline ? "Online" : "Venue TBD"),
                event_location: formData.venue || formData.location || (formData.isOnline ? "Online" : "Venue TBD"),
                selectedDepartments: formData.restrictedToCollege ? (formData.selectedDepartments || []) : [],
                selectedYears: formData.restrictedToCollege ? (formData.selectedYears || []) : [],
                lowercase_title: (formData.title || "").toLowerCase(),
                college: (() => { const u = JSON.parse(localStorage.getItem('user') || '{}'); return u.institute || u.college || u.institute_name || u.university || ''; })(),
                hostUid: auth.currentUser.uid,
                is_active: formData.visibility === 'public',
                // Featured: store both field names so Browse.jsx picks it up regardless
                featured: formData.isFeatured === true,
                is_featured: formData.isFeatured === true,
                isFeatured: formData.isFeatured === true,
                start_time: startISO,
                start_timestamp: formData.startDate && formData.startTime ? Timestamp.fromDate(new Date(`${formData.startDate} ${formData.startTime}`)) : null,
                end_time: endISO,
                registrationEnabled: formData.registrationClosed ? false : (formData.registrationEnabled !== undefined ? formData.registrationEnabled : true),
                qrScanningEnabled: formData.qrScanning === true,
                qrScanning: formData.qrScanning === true,
                feedbackEnabled: formData.feedbackForm === true || formData.feedbackOpen === true || formData.feedbackEnabled === true,
                feedbackOpen: formData.feedbackForm === true || formData.feedbackOpen === true || formData.feedbackEnabled === true,
                feedbackForm: formData.feedbackForm === true || formData.feedbackOpen === true || formData.feedbackEnabled === true,
                seatPicker: formData.seatPicker === true,
                seatPickerEnabled: formData.seatPicker === true,
                foodEnabled: formData.foodEnabled === true,
                foodCoupons: formData.foodEnabled === true,
                foodOptions: formData.foodEnabled === true ? (formData.foodOptions || "Veg, Non-Veg") : "",
                vehicleEnabled: formData.vehicleEnabled === true,
                parkingEnabled: formData.vehicleEnabled === true,
                parkingInstructions: formData.vehicleEnabled === true ? (formData.parkingInstructions || "") : "",
                approvalRequired: formData.approvalRequired === true,
                requiresApproval: formData.approvalRequired === true,
                approval_required: formData.approvalRequired === true,
                lastUpdated: serverTimestamp()
            };

            const isFestEvent = formData.isFest === true;
            const targetCollection = isFestEvent ? "fests" : "events";
            
            if (isFestEvent) {
                finalPayload.isFest = true;
                finalPayload.festPricingModel = formData.festPricingModel || 'per_event';
                finalPayload.isFestPass = formData.festPricingModel === 'all_access';
                finalPayload.enableDirectRegistration = formData.festPricingModel === 'all_access';
                finalPayload.type = isSuperAdmin ? (formData.festType || 'institution') : 'admin';
                if (finalPayload.type === 'admin') {
                    finalPayload.requiresApprovalForSubEvents = false;
                }
            } else {
                finalPayload.isFest = false;
                finalPayload.festPricingModel = 'none';
                finalPayload.isFestPass = false;
                finalPayload.enableDirectRegistration = true;
            }

            let selectedFestObj = null;
            let isSubEventPending = false;
            // If Admin selected a parent Fest
            if (!isFestEvent && formData.parentEventId) {
                selectedFestObj = availableFests.find(f => f.id === formData.parentEventId);
                // If it's an admin fest, no approval needed. If institution, follow the flag.
                isSubEventPending = selectedFestObj?.type === 'admin' ? false : selectedFestObj?.requiresApprovalForSubEvents === true;
                
                finalPayload.parentEventId = formData.parentEventId;
                finalPayload.is_sub_event = true;
                finalPayload.status = isSubEventPending ? 'pending_approval' : 'approved';
                finalPayload.createdBy = auth.currentUser.uid;
            } else if (!isFestEvent) {
                finalPayload.parentEventId = null;
                finalPayload.is_sub_event = false;
                finalPayload.status = 'approved';
            }

            let parentId = eventId;

            if (eventId) {
                await setDoc(doc(db, targetCollection, eventId), finalPayload, { merge: true });
                const nameDelta = originalTitle && originalTitle !== formData.title 
                    ? `(Renamed from "${originalTitle}")` 
                    : "";
                await createAuditLog("EVENT_UPDATED", `Host updated event details: ${formData.title} ${nameDelta} (${eventId})`);
                setOriginalTitle(formData.title);
            } else {
                const newDoc = await addDoc(collection(db, targetCollection), {
                    ...finalPayload,
                    createdAt: serverTimestamp(),
                    status: finalPayload.status || 'Active',
                    registrationsCount: 0
                });
                parentId = newDoc.id;
                await createAuditLog("EVENT_CREATED", `Host launched new event: ${formData.title} (${newDoc.id})`);
                if (isSubEventPending && selectedFestObj?.hostUid) {
                    NotificationService.sendFestHostSubEventApprovalRequestNotification(
                        selectedFestObj.hostUid,
                        auth.currentUser?.displayName || auth.currentUser?.email || 'A host',
                        formData.title,
                        selectedFestObj.title || selectedFestObj.name || 'Fest',
                        parentId
                    ).catch(() => {});
                }
            }

            const newSubEventIds = formData.subEventIds || [];
            const subEventsPromises = hostEvents.filter(evt => evt.id !== parentId).map(async (evt) => {
                const isSub = newSubEventIds.includes(evt.id);
                // In subevents array, it's always an event.
                const evtRef = doc(db, "events", evt.id);
                if (isSub) {
                    await setDoc(evtRef, { is_sub_event: true, parentEventId: parentId }, { merge: true });
                } else {
                    if (evt.parentEventId === parentId || evt.is_sub_event) {
                        await setDoc(evtRef, { is_sub_event: false, parentEventId: null }, { merge: true });
                    }
                }
            });
            await Promise.all(subEventsPromises);

            localStorage.removeItem("home_data_cache_v8");
            localStorage.removeItem("home_data_cache_time_v8");
            localStorage.removeItem("home_data_cache_v9");
            localStorage.removeItem("browse_events_cache_v9");
            localStorage.removeItem("browse_featured_cache_v9");
            CacheStore.remove("browse_events_v12").catch(() => {});
            CacheStore.remove("browse_events_v11").catch(() => {});

            const eventUrl = `https://hubverse.in/event/register?event=${eventId || ''}`;
            const copySuccess = await navigator.clipboard.writeText(eventUrl).then(() => true).catch(() => false);

            showToast(
                'success',
                eventId ? 'Event Updated' : 'Event Launched',
                eventId
                    ? 'Your event has been updated successfully.'
                    : `Your event is now live on Hubverse.${copySuccess ? ' Event link copied to clipboard.' : ''}`,
                () => handleBack()
            );
        } catch (error) {
            console.error("Cloud Synchro Failure:", error);
            if (error.code === 'permission-denied') {
                showToast('error', 'Creation Failed', 'Please ensure your start date and time are set in the future. Past events cannot be created.');
            } else {
                showToast('error', 'Sync Failed', 'Please check your connection and try again.');
            }
        } finally {
            setLoading(false);
        }
    };

    const getStepMetadata = () => {
        switch(step) {
            case 1: return { name: 'Basics', icon: 'basics' };
            case 2: return { name: 'Schedule', icon: 'schedule' };
            case 3: return { name: 'Audience', icon: 'audience' };
            case 4: return { name: 'Settings', icon: 'settings' };
            case 5: return { name: 'Forms', icon: 'forms' };
            default: return { name: 'Basics', icon: 'basics' };
        }
    };

    const metadata = getStepMetadata();

    return (
        <div className="host-create-page">
            {createPortal(
                <AnimatePresence>
                    {toast && (
                        <motion.div
                            className="hc-toast-overlay"
                            onClick={(e) => { if (e.target === e.currentTarget && !toast.showCancel) closeToast(); }}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                        >
                            <motion.div
                                className="hc-toast-box"
                                initial={{ opacity: 0, scale: 0.9, y: 10 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.9, y: 10 }}
                                transition={{ type: 'spring', stiffness: 340, damping: 26 }}
                            >
                                <div className={`hc-toast-icon ${toast.type}`}>
                                    {toast.type === 'success' && (
                                        <>
                                            {[0, 1, 2].map(i => (
                                                <motion.span
                                                    key={i}
                                                    className="hc-toast-burst-ring"
                                                    initial={{ opacity: 0.5, scale: 0.6 }}
                                                    animate={{ opacity: 0, scale: 2.4 }}
                                                    transition={{ duration: 0.9, delay: 0.1 + i * 0.12, ease: 'easeOut' }}
                                                />
                                            ))}
                                            <motion.svg
                                                width="30" height="30" viewBox="0 0 24 24" fill="none"
                                                initial={{ scale: 0, rotate: -20 }}
                                                animate={{ scale: 1, rotate: 0 }}
                                                transition={{ type: 'spring', stiffness: 380, damping: 18, delay: 0.08 }}
                                            >
                                                <motion.path
                                                    d="M20 6L9 17L4 12"
                                                    stroke="#8B5A2B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                                                    initial={{ pathLength: 0 }}
                                                    animate={{ pathLength: 1 }}
                                                    transition={{ duration: 0.4, delay: 0.22, ease: 'easeOut' }}
                                                />
                                            </motion.svg>
                                        </>
                                    )}
                                    {toast.type === 'error' && (
                                        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#E05252" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <circle cx="12" cy="12" r="10" />
                                            <line x1="12" y1="8" x2="12" y2="12" />
                                            <line x1="12" y1="16" x2="12.01" y2="16" />
                                        </svg>
                                    )}
                                    {toast.type === 'info' && (
                                        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <circle cx="12" cy="12" r="10" />
                                            <line x1="12" y1="16" x2="12" y2="12" />
                                            <line x1="12" y1="8" x2="12.01" y2="8" />
                                        </svg>
                                    )}
                                </div>
                                <h3 className="hc-toast-title">{toast.title}</h3>
                                <p className="hc-toast-message">{toast.message}</p>
                                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                                    {toast.showCancel && (
                                        <button className="hc-toast-btn" style={{ background: '#F4EBE0', color: 'var(--host-text-main)', boxShadow: 'none' }} onClick={closeToast}>
                                            Cancel
                                        </button>
                                    )}
                                    <button className="hc-toast-btn" style={toast.showCancel ? { background: '#E05252', boxShadow: '0 8px 20px rgba(224,82,82,0.3)' } : {}} onClick={confirmToast}>
                                        {toast.showCancel ? 'Delete' : 'OK'}
                                    </button>
                                </div>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
            <div className="hc-content-wrap">
            <div className="hc-breadcrumb" onClick={() => handleBack()}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
                Event Builder
            </div>

            <header className="header-top">
                <div className="title-group">
                    <h1>Launch Your Event</h1>
                    <p>Create unforgettable experiences in minutes. From hackathons to seminars.</p>
                </div>
                <div className="stepper-group">
                    {[1, 2, 3, 4, 5].map(num => (
                        <div 
                            key={num} 
                            className={`step-circle ${num === step ? 'active' : ''} ${num < step ? 'completed' : ''}`}
                            onClick={() => {
                                // NAVIGATION GUARD: Allow jumping back anytime.
                                // Jumping forward requires the current step's required fields to be filled.
                                if (num < step) {
                                    setStep(num);
                                    window.scrollTo(0, 0);
                                    return;
                                }
                                const result = validateStep(step);
                                if (result.valid) {
                                    setStep(num);
                                    window.scrollTo(0, 0);
                                } else {
                                    showToast('info', 'Fill Required Fields', result.message);
                                }
                            }}
                            style={{ cursor: 'pointer' }}
                            title={`Jump to Step ${num}`}
                        >
                            {num}
                        </div>
                    ))}
                </div>
            </header>

            <div className="section-bar">
                <div className="section-bar-content">
                    <div className="step-info" style={{display: 'flex', alignItems: 'center', gap: '16px'}}>
                        <div className="step-icon-bg" style={{background: 'rgba(255,255,255,0.1)', padding: '12px', borderRadius: '12px'}}>
                            <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
                                {step === 1 && <path d="M14.5793 25.6603H20.9943C21.613 25.6603 22.2064 25.4146 22.644 24.9771C23.0815 24.5395 23.3273 23.9461 23.3273 23.3273V13.9936M14.5793 25.6603C13.9605 25.6603 13.3671 25.4146 12.9295 24.9771C12.492 24.5395 12.2462 23.9461 12.2462 23.3273V13.9936M14.5793 25.6603V13.9936M23.3273 13.9936C23.3273 13.3748 23.0815 12.7814 22.644 12.3438C22.2064 11.9063 21.613 11.6606 20.9943 11.6606H14.5793M23.3273 13.9936V7.32727C23.3273 6.64333 23.0558 5.98734 22.5724 5.50392C22.089 5.0205 21.433 4.74896 20.7491 4.74896H7.24911C6.56518 4.74896 5.90919 5.0205 5.42577 5.50392C4.94235 5.98734 4.67081 6.64333 4.67081 7.32727V20.6606C4.67081 21.3445 4.94235 22.0005 5.42577 22.484C5.90919 22.9674 6.56518 23.2389 7.24911 23.2389H12.2462M16.3291 2.33273L16.3291 7.1661M11.6624 2.33273V7.1661" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>}
                                {step === 2 && <path d="M12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2ZM12 6V12L16 14" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>}
                                {step === 3 && <path d="M17 21V19C17 16.7909 15.2091 15 13 15H5C2.79086 15 1 16.7909 1 19V21M23 21V19C23 17.7013 22.3815 16.5467 21.4175 15.804M16 3.13012C16.8584 2.42886 17.9405 2 19.1111 2C21.2589 2 23 3.79086 23 6C23 8.20914 21.2589 10 19.1111 10C17.9405 10 16.8584 9.57114 16 8.86988M13 7C13 9.20914 11.2091 11 9 11C6.79086 11 5 9.20914 5 7C5 4.79086 6.79086 3 9 3C11.2091 3 13 4.79086 13 7Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>}
                                {step === 4 && (
                                    <>
                                        <path d="M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    </>
                                )}
                                {step === 5 && <path d="M9 11L12 14L22 4M21 12V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V5C3 4.46957 3.21071 3.96086 3.58579 3.58579C3.96086 3.21071 4.46957 3 5 3H16" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>}
                            </svg>
                        </div>
                        <div className="step-text">
                           <span className="step-count" style={{color: 'rgba(255,255,255,0.6)', fontSize: '14px', display: 'block'}}>Step {step} of 5</span>
                           <span className="step-name">{metadata.name}</span>
                        </div>
                    </div>
                    <div className="step-progress-text" style={{color: 'rgba(255,255,255,0.6)', fontSize: '48px', fontWeight: '700'}}>{step}/5</div>
                </div>
                <div className="progress-track">
                    <div className="progress-fill" style={{width: `${(step/5) * 100}%`}}></div>
                </div>
            </div>

            <main className="form-grid" style={{ gridTemplateColumns: step === 1 ? '1fr 320px' : '1fr' }}>
                <div className="form-left">
                    {step === 1 && (
                        <div className="step-1-content">
                            <div className="precision-section">
                                <div className="form-section-title">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M1 12C1 12 5 4 12 4C19 4 23 12 23 12C23 12 19 20 12 20C5 20 1 12 1 12Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/>
                                    </svg>
                                    Event Visibility
                                </div>
                                <div className="card-row">
                                    <div className={`selection-card ${formData.visibility === 'public' ? 'active' : ''}`} onClick={() => handleSelect('visibility', 'public')}>
                                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={formData.visibility === 'public' ? '#8B5A2B' : 'rgba(26,26,26,0.3)'} strokeWidth="1.6"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                                        <h4>Public</h4>
                                        <p>Everyone can see and register</p>
                                    </div>
                                    <div className={`selection-card ${formData.visibility === 'draft' ? 'active' : ''}`} onClick={() => handleSelect('visibility', 'draft')}>
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={formData.visibility === 'draft' ? '#8B5A2B' : 'rgba(26,26,26,0.3)'} strokeWidth="1.6"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                                        <h4>Draft</h4>
                                        <p>Hidden, admins only</p>
                                    </div>
                                </div>
                            </div>

                            <div className="precision-section" style={{ marginTop: '24px' }}>
                                <div className="form-section-title">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                                    </svg>
                                    Featured Placement
                                </div>
                                <div style={{
                                    display: 'flex', alignItems: 'center', gap: '16px', justifyContent: 'space-between',
                                    padding: '20px', borderRadius: '16px',
                                    border: formData.isFeatured ? '1.5px solid rgba(139,90,43,0.35)' : '1.5px solid rgba(139,90,43,0.12)',
                                    background: formData.isFeatured ? 'rgba(139,90,43,0.07)' : 'rgba(139,90,43,0.03)',
                                    transition: 'all 0.25s ease',
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
                                        <div style={{
                                            width: '40px', height: '40px', borderRadius: '11px', flexShrink: 0,
                                            background: 'rgba(139,90,43,0.12)', color: '#8B5A2B',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        }}>
                                            <svg width="18" height="18" viewBox="0 0 24 24" fill={formData.isFeatured ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                                                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                                            </svg>
                                        </div>
                                        <div style={{ minWidth: 0 }}>
                                            <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#2C1B12' }}>Feature this event on Browse</h4>
                                            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'rgba(26,26,26,0.6)', fontWeight: 500, lineHeight: 1.5 }}>
                                                Pins the event to the top carousel on the Browse page. Effective once you set visibility to Public.
                                            </p>
                                        </div>
                                    </div>
                                    <label className="hc-switch" style={{ flexShrink: 0 }}>
                                        <input type="checkbox" checked={!!formData.isFeatured} onChange={() => handleSelect('isFeatured', !formData.isFeatured)} />
                                        <span className="hc-slider"></span>
                                    </label>
                                </div>
                            </div>

                            <div className="precision-section" style={{marginTop: '24px'}}>
                                <div className="form-section-title">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                        <circle cx="7" cy="7" r="1.5" fill="currentColor"/>
                                    </svg>
                                    Event Type & Structure
                                </div>
                                <div className="card-row">
                                    <div className={`selection-card ${!formData.isFest ? 'active' : ''}`} onClick={() => setFormData(prev => ({ ...prev, isFest: false, enableDirectRegistration: true, festPricingModel: 'none' }))}>
                                        <h4>Single Event</h4>
                                        <p>Standard event with direct tickets and registration</p>
                                    </div>
                                    {isSuperAdmin && (
                                        <div className={`selection-card ${formData.isFest && formData.festType === 'institution' ? 'active' : ''}`} onClick={() => setFormData(prev => ({ ...prev, isFest: true, festType: 'institution', enableDirectRegistration: prev.festPricingModel === 'all_access' }))}>
                                            <h4>Institution Fest</h4>
                                            <p>Global multi-event fest for the entire college</p>
                                        </div>
                                    )}
                                    <div className={`selection-card ${formData.isFest && (!isSuperAdmin || formData.festType === 'admin') ? 'active' : ''}`} onClick={() => setFormData(prev => ({ ...prev, isFest: true, festType: 'admin', enableDirectRegistration: prev.festPricingModel === 'all_access' }))}>
                                        <h4>Fest / Festival Hub</h4>
                                        <p>Multi-event container hosting multiple sub-events</p>
                                    </div>
                                </div>
                            </div>
                            
                            {formData.isFest && (
                                <div className="precision-section" style={{marginTop: '24px', padding: '24px', background: 'rgba(139, 90, 43, 0.05)', borderRadius: '24px', border: '1.5px dashed rgba(139, 90, 43, 0.25)'}}>
                                    <div className="form-section-title" style={{color: 'var(--host-brown-primary)'}}>
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 15h0M2 9.5h20"/>
                                        </svg>
                                        Fest Pricing & Ticketing Model
                                    </div>
                                    <p style={{fontSize: '13px', color: 'var(--host-text-muted)', margin: '0 0 16px 0'}}>
                                        Choose whether attendees buy one pass for the whole fest or pay for each event separately:
                                    </p>
                                    <div className="card-row">
                                        <div 
                                            className={`selection-card ${formData.festPricingModel === 'all_access' ? 'active' : ''}`} 
                                            onClick={() => setFormData(prev => ({ ...prev, festPricingModel: 'all_access', enableDirectRegistration: true, isFestPass: true }))}
                                        >
                                            <div style={{display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px'}}>
                                                <span style={{fontSize: '18px'}}>🎟️</span>
                                                <h4 style={{margin: 0}}>Whole Fest Pass (All-Access)</h4>
                                            </div>
                                            <p>Charge one fee for the entire fest. Attendees buy a Fest Pass granting access to sub-events.</p>
                                        </div>
                                        <div 
                                            className={`selection-card ${formData.festPricingModel !== 'all_access' ? 'active' : ''}`} 
                                            onClick={() => setFormData(prev => ({ ...prev, festPricingModel: 'per_event', enableDirectRegistration: false, isFestPass: false }))}
                                        >
                                            <div style={{display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px'}}>
                                                <span style={{fontSize: '18px'}}>🎯</span>
                                                <h4 style={{margin: 0}}>Pay Per Event (Individual Tickets)</h4>
                                            </div>
                                            <p>No fee for the fest itself. Each sub-event charges its own registration fee separately.</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {isSuperAdmin && formData.isFest && formData.festType === 'institution' && (
                                <div className="precision-section" style={{marginTop: '24px'}}>
                                    <div className="form-section-title">
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                        </svg>
                                        Sub-Event Approval
                                    </div>
                                    <div className="card-row">
                                        <div className={`selection-card ${formData.requiresApprovalForSubEvents !== false ? 'active' : ''}`} onClick={() => setFormData(prev => ({ ...prev, requiresApprovalForSubEvents: true }))}>
                                            <h4>Require Approval</h4>
                                            <p>Admins must submit sub-events for your approval</p>
                                        </div>
                                        <div className={`selection-card ${formData.requiresApprovalForSubEvents === false ? 'active' : ''}`} onClick={() => setFormData(prev => ({ ...prev, requiresApprovalForSubEvents: false }))}>
                                            <h4>Auto-Approve</h4>
                                            <p>Admins can add sub-events instantly</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {!formData.isFest && (
                                <div className="precision-section" style={{marginTop: '24px'}}>
                                    <label className="input-label">Associate with a Fest (Optional)</label>
                                    <SmoothSelect
                                        id="input-parentEventId"
                                        value={formData.parentEventId || ''}
                                        onChange={val => setFormData(prev => ({ ...prev, parentEventId: val }))}
                                        placeholder="No Parent Fest (Standalone Event)"
                                        options={[
                                            { value: '', label: 'No Parent Fest (Standalone Event)' },
                                            ...availableFests.map(fest => ({
                                                value: fest.id,
                                                label: fest.title
                                            }))
                                        ]}
                                    />
                                    {formData.parentEventId && availableFests.find(f => f.id === formData.parentEventId)?.requiresApprovalForSubEvents && (
                                        <div style={{marginTop: '12px', padding: '12px', background: 'rgba(255, 170, 0, 0.1)', border: '1px solid rgba(255, 170, 0, 0.3)', borderRadius: '8px', color: '#B37400', fontSize: '13px', display: 'flex', gap: '8px', alignItems: 'flex-start'}}>
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{marginTop: '2px', flexShrink: 0}}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                                            <span>This event will be sent to the Superadmin for approval before it appears under <strong>{availableFests.find(f => f.id === formData.parentEventId)?.title}</strong>.</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="precision-section">
                                <label className="input-label">Event Title <span className="required-indicator">*</span></label>
                                <input 
                                    id="input-title"
                                    type="text" 
                                    name="title" 
                                    className={`input-field ${formErrors.title ? 'input-error' : ''}`} 
                                    placeholder="Something Awesome 2024" 
                                    value={formData.title} 
                                    onChange={handleInputChange} 
                                />
                                {formErrors.title && <InlineError message={formErrors.title} />}
                            </div>
                            <div className="precision-section">
                                <label className="input-label">About Event <span className="required-indicator">*</span></label>
                                <textarea 
                                    id="input-description"
                                    name="description" 
                                    className={`input-field textarea-field ${formErrors.description ? 'input-error' : ''}`} 
                                    placeholder="Tell everyone what makes this event special..." 
                                    value={formData.description} 
                                    onChange={handleInputChange} 
                                />
                                {formErrors.description && <InlineError message={formErrors.description} />}
                            </div>
                            <div className="precision-section">
                                <label className="input-label">Special Note <span style={{fontSize: '12px', fontWeight: '400', color: 'rgba(0,0,0,0.4)'}}>(Optional)</span></label>
                                <textarea 
                                    id="input-specialNote"
                                    name="specialNote" 
                                    className="input-field textarea-field" 
                                    placeholder="Add any special instructions, eligibility notes, or important guidelines for attendees..." 
                                    value={formData.specialNote || ''} 
                                    onChange={handleInputChange} 
                                    rows={3}
                                />
                                <p style={{ fontSize: '12px', opacity: 0.6, margin: '4px 0 0 0' }}>
                                    This note will be prominently highlighted to attendees on the event registration page.
                                </p>
                            </div>
                            <div className="precision-section">
                                <div className="form-section-title">Registration Type</div>
                                <div className="card-row">
                                    <div className={`selection-card ${formData.registrationType === 'individual' ? 'active' : ''}`} onClick={() => handleSelect('registrationType', 'individual')}>
                                        <h4>Individual</h4>
                                    </div>
                                    <div className={`selection-card ${formData.registrationType === 'team' ? 'active' : ''}`} onClick={() => handleSelect('registrationType', 'team')}>
                                        <h4>Team</h4>
                                    </div>
                                </div>
                                {formData.registrationType === 'team' && (
                                    <div className="grid-2-col" style={{marginTop: '16px'}}>
                                        <div>
                                            <label className="input-label">Min Team Size</label>
                                            <input id="input-teamSizeMin" type="number" name="teamSizeMin" className={`input-field ${formErrors.teamSizeMin ? 'input-error' : ''}`} value={formData.teamSizeMin} onChange={handleInputChange} min="1" max="10" />
                                            {formErrors.teamSizeMin && <InlineError message={formErrors.teamSizeMin} />}
                                        </div>
                                        <div>
                                            <label className="input-label">Max Team Size</label>
                                            <input id="input-teamSizeMax" type="number" name="teamSizeMax" className={`input-field ${formErrors.teamSizeMax ? 'input-error' : ''}`} value={formData.teamSizeMax} onChange={handleInputChange} min="2" max="20" />
                                            {formErrors.teamSizeMax && <InlineError message={formErrors.teamSizeMax} />}
                                        </div>
                                    </div>
                                )}
                            </div>
                            {formData.isFest && (
                                <>
                                    <div className="precision-section" style={{marginTop: '24px'}}>
                                        <label className="input-label">Select Sub-Events (Optional)</label>
                                        <p style={{fontSize: '12px', color: 'var(--host-text-muted)', marginTop: '4px', marginBottom: '12px'}}>
                                            Check any events below to instantly link them as Sub-Events. They will be featured as beautiful cards on this event's registration page!
                                        </p>
                                        <div style={{display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '200px', overflowY: 'auto', padding: '12px', border: '1px solid rgba(0,0,0,0.1)', borderRadius: '12px'}}>
                                            {hostEvents.filter(evt => evt.id !== eventId).map(evt => {
                                                const subEventIdsList = formData.subEventIds || [];
                                                const isChecked = subEventIdsList.includes(evt.id);
                                                const orderIndex = subEventIdsList.indexOf(evt.id);
                                                return (
                                                    <div key={evt.id} style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 12px', background: isChecked ? 'rgba(139, 90, 43, 0.05)' : 'transparent', borderRadius: '8px', border: isChecked ? '1px solid var(--host-brown-primary)' : '1px solid rgba(0,0,0,0.05)'}}>
                                                        <label style={{display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', flex: 1, margin: 0, padding: '4px 0'}}>
                                                            <input 
                                                                type="checkbox" 
                                                                checked={isChecked}
                                                                onChange={() => {
                                                                    const newList = isChecked 
                                                                        ? subEventIdsList.filter(id => id !== evt.id) 
                                                                        : [...subEventIdsList, evt.id];
                                                                    setFormData(prev => ({...prev, subEventIds: newList}));
                                                                }}
                                                                style={{accentColor: 'var(--host-brown-primary)', width: '18px', height: '18px', cursor: 'pointer'}}
                                                            />
                                                            <span style={{fontSize: '14px', fontWeight: isChecked ? '600' : '400', color: isChecked ? 'var(--host-brown-primary)' : '#1a1a1a'}}>{evt.title}</span>
                                                        </label>
                                                        {isChecked && (
                                                            <div style={{display: 'flex', alignItems: 'center', gap: '6px'}} onClick={e => e.stopPropagation()}>
                                                                <span style={{fontSize: '11px', color: 'var(--host-text-muted)', fontWeight: '600'}}>Order:</span>
                                                                <div style={{ width: '64px' }} onClick={(e) => e.stopPropagation()}>
                                                                    <SmoothSelect
                                                                        className="compact"
                                                                        value={orderIndex}
                                                                        onChange={(val) => {
                                                                            const targetIndex = parseInt(val);
                                                                            const updatedList = [...subEventIdsList];
                                                                            updatedList.splice(orderIndex, 1);
                                                                            updatedList.splice(targetIndex, 0, evt.id);
                                                                            setFormData(prev => ({...prev, subEventIds: updatedList}));
                                                                        }}
                                                                        options={subEventIdsList.map((_, idx) => ({ value: idx, label: String(idx + 1) }))}
                                                                    />
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                            {hostEvents.filter(evt => evt.id !== eventId).length === 0 && (
                                                <p style={{fontSize: '12px', opacity: 0.5, textAlign: 'center', margin: 0}}>No other events found.</p>
                                            )}
                                        </div>
                                    </div>
                                    {formData.subEventIds && formData.subEventIds.length > 0 && (
                                        <div className="precision-section" style={{marginTop: '16px'}}>
                                            <label className="input-label">Sub-Event Registration Mode</label>
                                            <div className="card-row" style={{marginTop: '8px', display: 'flex', gap: '16px'}}>
                                                <div 
                                                    className={`selection-card ${formData.subEventLimit === 'single' ? 'active' : ''}`} 
                                                    onClick={() => setFormData(prev => ({...prev, subEventLimit: 'single'}))}
                                                    style={{
                                                        flex: 1, padding: '16px', borderRadius: '16px', 
                                                        border: formData.subEventLimit === 'single' ? '1.5px solid var(--host-brown-primary)' : '1.5px solid rgba(0,0,0,0.1)', 
                                                        background: formData.subEventLimit === 'single' ? 'rgba(139, 90, 43, 0.05)' : 'white',
                                                        cursor: 'pointer', transition: 'all 0.2s ease'
                                                    }}
                                                >
                                                    <h4 style={{margin: 0, fontSize: '14px', color: formData.subEventLimit === 'single' ? 'var(--host-brown-primary)' : '#1a1a1a'}}>Single Selection Only</h4>
                                                    <p style={{margin: '4px 0 0 0', fontSize: '11px', opacity: 0.6, color: '#444', lineHeight: 1.3}}>Members can register for only one of these sub-events.</p>
                                                </div>
                                                <div 
                                                    className={`selection-card ${formData.subEventLimit !== 'single' ? 'active' : ''}`} 
                                                    onClick={() => setFormData(prev => ({...prev, subEventLimit: 'multiple'}))}
                                                    style={{
                                                        flex: 1, padding: '16px', borderRadius: '16px', 
                                                        border: formData.subEventLimit !== 'single' ? '1.5px solid var(--host-brown-primary)' : '1.5px solid rgba(0,0,0,0.1)', 
                                                        background: formData.subEventLimit !== 'single' ? 'rgba(139, 90, 43, 0.05)' : 'white',
                                                        cursor: 'pointer', transition: 'all 0.2s ease'
                                                    }}
                                                >
                                                    <h4 style={{margin: 0, fontSize: '14px', color: formData.subEventLimit !== 'single' ? 'var(--host-brown-primary)' : '#1a1a1a'}}>Multiple Selections Allowed</h4>
                                                    <p style={{margin: '4px 0 0 0', fontSize: '11px', opacity: 0.6, color: '#444', lineHeight: 1.3}}>Members can register for multiple sub-events freely.</p>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                            <div className="grid-2-col">
                                <div className="prize-schedule-section">
                                    <div className="form-section-title" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                                        <span style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 4H4a2 2 0 0 0 2 4M17 4h3a2 2 0 0 1-2 4"/></svg>
                                            Prize Pool
                                        </span>
                                        <button type="button" onClick={addPrizeItem} style={{background: 'var(--host-brown-primary)', color: 'white', border: 'none', padding: '6px 14px', borderRadius: '100px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap'}}>+ Add Prize Tier</button>
                                    </div>
                                    <div className="prize-cards-list">
                                        {formData.prizes?.map((item, idx) => {
                                            const keyId = item.id || idx;
                                            const nameError = (item.touched?.label || showPrizeErrors || formErrors[`prize_label_${keyId}`]) && !item.label?.trim();
                                            const cashError = (item.touched?.cash || showPrizeErrors || formErrors[`prize_cash_${keyId}`]) && (!String(item.cash !== undefined && item.cash !== null ? item.cash : '').trim() || Number(item.cash) < 0);
                                            return (
                                                <div key={idx} className="prize-item-card">
                                                    <div className="prize-card-top-row">
                                                        <div className="prize-field-group">
                                                            <label htmlFor={`input-prize_label_${keyId}`} className="input-label">
                                                                Prize Name <span className="required-indicator">*</span>
                                                            </label>
                                                            <input
                                                                id={`input-prize_label_${keyId}`}
                                                                type="text"
                                                                className={`input-field ${nameError ? 'input-error' : ''}`}
                                                                placeholder={idx === 0 ? "1st Prize" : idx === 1 ? "Runner Up" : idx === 2 ? "Best Innovation" : "e.g. Special Mention"}
                                                                value={item.label || item.lbl || ''}
                                                                onChange={(e) => handlePrizeFieldChange(idx, 'label', e.target.value)}
                                                                onBlur={() => handlePrizeBlur(idx, 'label')}
                                                            />
                                                            {nameError && (
                                                                <InlineError message="Prize Name is required" />
                                                            )}
                                                        </div>
                                                        <div className="prize-field-group">
                                                            <label htmlFor={`input-prize_cash_${keyId}`} className="input-label">
                                                                Prize Amount (₹) <span className="required-indicator">*</span>
                                                            </label>
                                                            <input
                                                                id={`input-prize_cash_${keyId}`}
                                                                type="text"
                                                                className={`input-field ${cashError ? 'input-error' : ''}`}
                                                                placeholder="Enter amount"
                                                                value={item.cash !== undefined && item.cash !== null && item.cash !== '' ? `₹${Number(item.cash).toLocaleString('en-IN')}` : ''}
                                                                onChange={(e) => handlePrizeCashChange(idx, e.target.value)}
                                                                onBlur={() => handlePrizeBlur(idx, 'cash')}
                                                            />
                                                            {cashError && (
                                                                <InlineError message="Prize Amount is required" />
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="prize-field-group">
                                                        <label htmlFor={`prize-rewards-${idx}`} className="input-label">
                                                            Additional Rewards (Optional)
                                                        </label>
                                                        <input
                                                            id={`prize-rewards-${idx}`}
                                                            type="text"
                                                            className="input-field"
                                                            placeholder="Goodies, Certificate, Internship, Swag Kit..."
                                                            value={item.rewards || ''}
                                                            onChange={(e) => handlePrizeFieldChange(idx, 'rewards', e.target.value)}
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => removePrizeItem(idx)}
                                                        className="prize-remove-btn"
                                                    >
                                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                            <polyline points="3 6 5 6 21 6"></polyline>
                                                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                            <line x1="10" y1="11" x2="10" y2="17"></line>
                                                            <line x1="14" y1="11" x2="14" y2="17"></line>
                                                        </svg>
                                                        Remove
                                                    </button>
                                                </div>
                                            );
                                        })}
                                        {(!formData.prizes || formData.prizes.length === 0) && (
                                            <p style={{fontSize: '13px', opacity: 0.6, textAlign: 'center', padding: '16px 10px', margin: 0, fontWeight: 500}}>No prize tiers added yet. Click "+ Add Prize Tier" to add one.</p>
                                        )}
                                    </div>
                                </div>
                                <div className="prize-schedule-section">
                                    <div className="form-section-title" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px'}}>
                                        <span style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                                            Schedule
                                        </span>
                                        <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
                                            <input 
                                                type="file" 
                                                id="schedulePdfUpload" 
                                                style={{display: 'none'}} 
                                                accept="application/pdf"
                                                onChange={handleSchedulePdfUpload}
                                            />
                                            <button 
                                                type="button" 
                                                onClick={() => document.getElementById('schedulePdfUpload').click()} 
                                                style={{background: 'rgba(139, 90, 43, 0.1)', color: 'var(--host-brown-primary)', border: '1.5px dashed rgba(139, 90, 43, 0.4)', padding: '6px 14px', borderRadius: '100px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap'}}
                                                disabled={uploadingSchedulePdf}
                                            >
                                                {uploadingSchedulePdf ? 'Uploading...' : 'Upload PDF'}
                                            </button>
                                            <span style={{fontSize: '11px', opacity: 0.5}}>OR</span>
                                            <button onClick={addScheduleItem} style={{background: 'var(--host-brown-primary)', color: 'white', border: 'none', padding: '6px 14px', borderRadius: '100px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap'}}>+ Add Item</button>
                                        </div>
                                    </div>
                                    <div className="schedule-list">
                                        {formData.schedulePdfUrl && (
                                            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', background: 'rgba(139, 90, 43, 0.05)', borderRadius: '8px', marginBottom: '12px', border: '1px solid rgba(139, 90, 43, 0.2)'}}>
                                                <div style={{display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--host-brown-primary)', fontSize: '13px', fontWeight: 500}}>
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                                                    <a href={formData.schedulePdfUrl} target="_blank" rel="noreferrer" style={{color: 'inherit', textDecoration: 'underline'}}>View Uploaded Schedule PDF</a>
                                                </div>
                                                <button type="button" onClick={() => setFormData({...formData, schedulePdfUrl: ''})} style={{background: 'none', border: 'none', color: '#E05252', cursor: 'pointer', fontSize: '13px', fontWeight: 500}}>Remove</button>
                                            </div>
                                        )}
                                        {formData.schedule?.map((item, idx) => {
                                            const labelErr = formErrors[`schedule_label_${idx}`];
                                            const timeErr = formErrors[`schedule_time_${idx}`];
                                            return (
                                                <div key={idx} style={{display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '8px'}}>
                                                    <div className="schedule-row">
                                                        <input id={`input-schedule_label_${idx}`} type="text" className={`schedule-input label-input ${labelErr ? 'input-error' : ''}`} placeholder="e.g. Opening" value={item.label} onChange={(e) => handleScheduleChange(idx, 'label', e.target.value)} />
                                                        <input id={`input-schedule_time_${idx}`} type="text" className={`schedule-input time-input ${timeErr ? 'input-error' : ''}`} placeholder="10:00 AM" value={item.time} onChange={(e) => handleScheduleChange(idx, 'time', e.target.value)} />
                                                        <button onClick={() => removeScheduleItem(idx)} style={{background: 'none', border: 'none', color: '#E05252', cursor: 'pointer', fontSize: '16px', padding: '0 4px', flexShrink: 0}}>×</button>
                                                    </div>
                                                    {labelErr && <InlineError message={labelErr} />}
                                                    {timeErr && <InlineError message={timeErr} />}
                                                </div>
                                            );
                                        })}
                                        {(!formData.schedule || formData.schedule.length === 0) && (
                                            <p style={{fontSize: '12px', opacity: 0.5, textAlign: 'center', padding: '10px'}}>No schedule items added.</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="grid-2-col">
                                <div className="precision-section">
                                    <div className="form-section-title">
                                        <span>Poster <span style={{fontSize: '12px', fontWeight: '400', color: 'rgba(0,0,0,0.4)'}}>(Optional)</span></span>
                                    </div>
                                    <div 
                                        id="input-posterUrl"
                                        className="asset-placeholder" 
                                        style={{
                                            padding: '48px', 
                                            border: formErrors.posterUrl ? '1.5px solid #E05252' : '1px dashed rgba(26,26,26,0.1)', 
                                            borderRadius: '24px', 
                                            textAlign: 'center', 
                                            cursor: 'pointer',
                                            position: 'relative',
                                            overflow: 'hidden',
                                            background: formData.posterUrl ? `url(${formData.posterUrl}) center/cover no-repeat` : 'transparent'
                                        }}
                                        onClick={() => document.getElementById('posterInput').click()}
                                    >
                                        {!formData.posterUrl && !uploadingPoster && (
                                            <>
                                                <svg width="32" height="32" viewBox="0 0 24 24" fill="none"><path d="M12 16V8M12 8L15 11M12 8L9 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><path d="M3 15V19C3 19.5304 3.21071 20.0391 3.58579 20.4142C3.96086 20.7893 4.46957 21 5 21H19C19.5304 21 20.0391 20.7893 20.4142 20.4142C20.7893 20.0391 21 19.5304 21 19V15" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                                                <p style={{fontSize: '14px', fontWeight: '600', color: 'var(--host-text-muted)'}}>Upload poster</p>
                                            </>
                                        )}
                                        {uploadingPoster && <p style={{fontWeight: '600', color: 'var(--host-brown-primary)'}}>Uploading...</p>}
                                        {formData.posterUrl && <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, padding: '8px', background: 'rgba(0,0,0,0.5)', color: 'white', fontSize: '12px', fontWeight: '500'}}>Click to Change</div>}
                                    </div>
                                    {formErrors.posterUrl && <InlineError message={formErrors.posterUrl} />}
                                    {uploadSuccessPoster && (
                                        <div className="upload-inline-success">
                                            <span className="upload-success-icon">
                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                                            </span>
                                            <span>Poster uploaded successfully</span>
                                        </div>
                                    )}
                                    <input id="posterInput" type="file" style={{display: 'none'}} onChange={(e) => handleFileUpload(e, 'posterUrl')} />
                                </div>
                                <div className="precision-section">
                                    <div className="form-section-title">
                                        <span>Logo <span style={{fontSize: '12px', fontWeight: '400', color: 'rgba(0,0,0,0.4)'}}>(Optional)</span></span>
                                    </div>
                                    <div 
                                        id="input-logoUrl"
                                        className="asset-placeholder" 
                                        style={{
                                            padding: '48px', 
                                            border: formErrors.logoUrl ? '1.5px solid #E05252' : '1px dashed rgba(26,26,26,0.1)', 
                                            borderRadius: '24px', 
                                            textAlign: 'center', 
                                            cursor: 'pointer',
                                            position: 'relative',
                                            overflow: 'hidden',
                                            background: formData.logoUrl ? `url(${formData.logoUrl}) center/contain no-repeat` : 'transparent'
                                        }}
                                        onClick={() => document.getElementById('logoInput').click()}
                                    >
                                        {!formData.logoUrl && !uploadingLogo && (
                                            <>
                                                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{opacity: 0.5, marginBottom: '8px'}}><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>
                                                <p style={{fontSize: '14px', fontWeight: '600', color: 'var(--host-text-muted)'}}>Upload Logo</p>
                                            </>
                                        )}
                                        {uploadingLogo && <p style={{fontWeight: '600', color: 'var(--host-brown-primary)'}}>Uploading...</p>}
                                        {formData.logoUrl && <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, padding: '8px', background: 'rgba(0,0,0,0.5)', color: 'white', fontSize: '12px', fontWeight: '500'}}>Click to Change</div>}
                                    </div>
                                    {formErrors.logoUrl && <InlineError message={formErrors.logoUrl} />}
                                    {uploadSuccessLogo && (
                                        <div className="upload-inline-success">
                                            <span className="upload-success-icon">
                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                                            </span>
                                            <span>Logo uploaded successfully</span>
                                        </div>
                                    )}
                                    <input id="logoInput" type="file" style={{display: 'none'}} onChange={(e) => handleFileUpload(e, 'logoUrl')} />
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 2 && (
                        <div className="step-2-content">
                            <div className="grid-4-col">
                                <div id="input-startDate" className="date-time-card">
                                    <label className="input-label">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8B5A2B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                                        Start Date <span className="required-indicator">*</span>
                                    </label>
                                    <HcDatePicker value={formData.startDate} onChange={(v) => handleSelect('startDate', v)} />
                                    {formErrors.startDate && <InlineError message={formErrors.startDate} />}
                                </div>
                                <div id="input-endDate" className="date-time-card">
                                    <label className="input-label">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8B5A2B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                                        End Date <span className="required-indicator">*</span>
                                    </label>
                                    <HcDatePicker value={formData.endDate} onChange={(v) => handleSelect('endDate', v)} />
                                    {formErrors.endDate && <InlineError message={formErrors.endDate} />}
                                </div>
                                <div id="input-startTime" className="date-time-card">
                                    <label className="input-label">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8B5A2B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                                        Start Time <span className="required-indicator">*</span>
                                    </label>
                                    <HcTimePicker value={formData.startTime} onChange={(v) => handleSelect('startTime', v)} />
                                    {formErrors.startTime && <InlineError message={formErrors.startTime} />}
                                </div>
                                <div id="input-endTime" className="date-time-card">
                                    <label className="input-label">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8B5A2B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                                        End Time <span className="required-indicator">*</span>
                                    </label>
                                    <HcTimePicker value={formData.endTime} onChange={(v) => handleSelect('endTime', v)} />
                                    {formErrors.endTime && <InlineError message={formErrors.endTime} />}
                                </div>
                            </div>
                            <div className="precision-section" style={{marginTop: '24px', padding: '24px', background: 'rgba(11, 74, 18, 0.05)', borderRadius: '24px', border: '1px dashed rgba(11, 74, 18, 0.2)'}}>
                                <div className="toggle-wrapper">
                                    <div className="form-section-title" style={{margin: 0, color: '#0B4A12'}}>
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                                        Online Event
                                    </div>
                                    <label className="hc-switch"><input type="checkbox" checked={formData.isOnline} onChange={() => handleToggle('isOnline')} /><span className="hc-slider"></span></label>
                                </div>
                                <p style={{fontSize: '13px', opacity: 0.6, marginTop: '8px', marginBottom: 0}}>Enable for virtual sessions, webinars, or online internships.</p>
                                
                                {formData.isOnline ? (
                                    <div className="precision-section" style={{marginTop: '20px', marginBottom: 0}}>
                                        <label className="input-label">Meeting Link (Zoom / GMeet / Teams) <span style={{fontSize: '11px', opacity: 0.5, marginLeft: '5px', fontWeight: 'normal', textTransform: 'none'}}>(Optional)</span></label>
                                        <input type="url" name="meetingLink" className="input-field" style={{background: 'white'}} placeholder="https://meet.google.com/..." value={formData.meetingLink} onChange={handleInputChange} />
                                    </div>
                                ) : (
                                    <>
                                        <div className="venue-grid" style={{marginTop: '20px', marginBottom: 0}}>
                                            <div className="precision-section" style={{marginBottom: 0}}>
                                                <div className="form-section-title">
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                                                    Venue <span className="required-indicator">*</span>
                                                </div>
                                                <input id="input-venue" type="text" name="venue" className={`input-field ${formErrors.venue ? 'input-error' : ''}`} placeholder="Main Auditorium" value={formData.venue} onChange={handleInputChange} />
                                                {formErrors.venue && <InlineError message={formErrors.venue} />}
                                            </div>
                                            <div className="capacity-card">
                                                <div className="form-section-title">
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                                                    Capacity
                                                </div>
                                                <input type="number" name="capacity" className="input-field" placeholder="500" value={formData.capacity} onChange={handleInputChange} />
                                            </div>
                                        </div>
                                        <div className="precision-section" style={{marginTop: '16px', marginBottom: 0}}>
                                            <div className="form-section-title">
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                                                Google Maps Link <span style={{fontSize: '11px', opacity: 0.5, marginLeft: '5px', fontWeight: 'normal', textTransform: 'none'}}>(Optional)</span>
                                            </div>
                                            <input type="url" name="googleMapsLink" className="input-field" placeholder="https://maps.app.goo.gl/..." value={formData.googleMapsLink} onChange={handleInputChange} />
                                        </div>
                                    </>
                                )}
                            </div>

                            <div id="input-registrationDeadline" className="precision-section" style={{marginTop: '24px'}}>
                                <div className="form-section-title">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                                    Registration Deadline <span style={{fontSize: '12px', fontWeight: '400', color: 'rgba(0,0,0,0.4)'}}>(Optional)</span>
                                </div>
                                <HcDateTimePicker value={formData.registrationDeadline} onChange={(v) => handleSelect('registrationDeadline', v)} />
                                {formErrors.registrationDeadline && <InlineError message={formErrors.registrationDeadline} />}
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="step-3-content">
                            <div className="restricted-module">
                                <div className="toggle-wrapper">
                                    <div className="form-section-title" style={{color: '#E05252'}}>
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                                        VNR VJIET Only
                                    </div>
                                    <div style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                                        {formData.restrictedToCollege && (() => {
                                            const allSelected = formData.selectedDepartments.length === departments.length && formData.selectedYears.length === years.length;
                                            return (
                                                <button 
                                                    type="button" 
                                                    onClick={() => setFormData(prev => {
                                                        if (allSelected) {
                                                            return {...prev, selectedDepartments: [], selectedYears: []};
                                                        }
                                                        return {...prev, selectedDepartments: [...departments], selectedYears: [...years]};
                                                    })}
                                                    style={{fontSize: '11px', background: 'rgba(224, 82, 82, 0.1)', color: '#E05252', padding: '4px 8px', borderRadius: '6px', border: '1px solid rgba(224, 82, 82, 0.2)', cursor: 'pointer', fontWeight: 'bold'}}
                                                >
                                                    {allSelected ? 'Deselect All' : 'Select All'}
                                                </button>
                                            );
                                        })()}
                                        <label className="hc-switch"><input type="checkbox" checked={formData.restrictedToCollege} onChange={() => handleToggle('restrictedToCollege')} /><span className="hc-slider"></span></label>
                                    </div>
                                </div>
                                <p style={{fontSize: '14px', color: 'rgba(26,26,26,0.5)', margin: '0 0 16px 0'}}>Restrict to verified college students</p>
                                {formData.restrictedToCollege && (
                                    <>
                                        <label className="input-label">Departments</label>
                                        <div className="pill-group">{departments.map(dept => (<div key={dept} className={`choice-pill ${formData.selectedDepartments.includes(dept) ? 'active' : ''}`} onClick={() => togglePill('selectedDepartments', dept)}>{dept}</div>))}</div>
                                        <label className="input-label" style={{marginTop: '20px'}}>Years</label>
                                        <div className="pill-group">{years.map(year => (<div key={year} className={`choice-pill ${formData.selectedYears.includes(year) ? 'active' : ''}`} onClick={() => togglePill('selectedYears', year)}>{year}</div>))}</div>
                                    </>
                                )}
                            </div>
                            <div className="precision-section">
                                <div className="toggle-wrapper">
                                    <div className="form-section-title">
                                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                                        Paid Event
                                    </div>
                                    <label className="hc-switch"><input type="checkbox" checked={formData.isPaidEvent} onChange={() => handleToggle('isPaidEvent')} /><span className="hc-slider"></span></label>
                                </div>
                                <p style={{fontSize: '14px', color: 'rgba(26,26,26,0.5)', margin: '4px 0 16px 0'}}>Charge registration fee</p>
                                {formData.isPaidEvent && (
                                    <div style={{display: 'flex', flexDirection: 'column', gap: '24px'}}>
                                        <div className="precision-section" style={{marginTop: '24px', padding: '20px', background: 'rgba(0,0,0,0.02)', borderRadius: '16px', marginBottom: 0}}>
                                            <div className="toggle-wrapper" style={{marginBottom: '16px'}}>
                                                <div className="form-section-title" style={{margin: 0}}>
                                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>
                                                    Enable Standard Public Ticket
                                                </div>
                                                <label className="hc-switch"><input type="checkbox" checked={formData.enableStandardTicket} onChange={() => handleToggle('enableStandardTicket')} /><span className="hc-slider"></span></label>
                                            </div>
                                            
                                            {formData.enableStandardTicket && (
                                                <div className="grid-2-col" style={{marginTop: '16px', marginBottom: 0}}>
                                                    <div>
                                                        <label className="input-label">Standard Ticket Name <span className="required-indicator">*</span></label>
                                                        <input id="input-standardTicketLabel" type="text" name="standardTicketLabel" className={`input-field ${formErrors.standardTicketLabel ? 'input-error' : ''}`} style={{background: 'white'}} placeholder="e.g. Non-Member" value={formData.standardTicketLabel} onChange={handleInputChange} />
                                                        {formErrors.standardTicketLabel && <InlineError message={formErrors.standardTicketLabel} />}
                                                    </div>
                                                    <div>
                                                        <label className="input-label">Standard Price (₹) <span className="required-indicator">*</span></label>
                                                        <input id="input-eventFee" type="number" name="eventFee" className={`input-field ${formErrors.eventFee ? 'input-error' : ''}`} style={{background: 'white'}} placeholder="100" value={formData.eventFee} onChange={handleInputChange} />
                                                        {formErrors.eventFee && <InlineError message={formErrors.eventFee} />}
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <div className="membership-pricing-section" style={{background: 'rgba(139, 90, 43, 0.05)', padding: '24px', borderRadius: '24px', border: '1px dashed rgba(139, 90, 43, 0.2)'}}>
                                            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px'}}>
                                                <h3 style={{fontSize: '16px', margin: 0, color: 'var(--host-brown-primary)'}}>Smart Membership Pricing</h3>
                                                <button onClick={addMembershipPrice} style={{background: 'var(--host-brown-primary)', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '100px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer'}}>+ Add Category</button>
                                            </div>
                                            <p style={{fontSize: '13px', color: 'var(--host-text-muted)', marginBottom: '16px'}}>Offer discounted or special rates for specific members (e.g. IEEE, SIS).</p>
                                            
                                            <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
                                                {formData.membershipPricing?.map((m) => {
                                                    const lblErr = formErrors[`membership_label_${m.id}`];
                                                    const priceErr = formErrors[`membership_price_${m.id}`];
                                                    return (
                                                        <div key={m.id} style={{display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px', background: 'white', borderRadius: '16px', border: '1px solid rgba(0,0,0,0.05)'}}>
                                                            <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 40px', gap: '12px', alignItems: 'center'}}>
                                                                <div>
                                                                    <input id={`input-membership_label_${m.id}`} type="text" className={`input-field ${lblErr ? 'input-error' : ''}`} style={{padding: '12px 20px', fontSize: '14px'}} placeholder="e.g. IEEE Member *" value={m.label} onChange={(e) => updateMembershipPrice(m.id, 'label', e.target.value)} />
                                                                    {lblErr && <InlineError message={lblErr} />}
                                                                </div>
                                                                <div>
                                                                    <input id={`input-membership_price_${m.id}`} type="text" className={`input-field ${priceErr ? 'input-error' : ''}`} style={{padding: '12px 20px', fontSize: '14px'}} placeholder="Price (₹) *" value={m.price} onChange={(e) => updateMembershipPrice(m.id, 'price', e.target.value)} />
                                                                    {priceErr && <InlineError message={priceErr} />}
                                                                </div>
                                                                <button onClick={() => removeMembershipPrice(m.id)} style={{background: 'none', border: 'none', color: '#E05252', cursor: 'pointer', fontSize: '18px'}}>×</button>
                                                            </div>
                                                            <input 
                                                                type="text" 
                                                                className="input-field" 
                                                                style={{padding: '10px 16px', fontSize: '13px', borderStyle: 'dashed'}} 
                                                                placeholder="Ask a question? (e.g. Enter IEEE ID)" 
                                                                value={m.verificationQuestion || ''} 
                                                                onChange={(e) => updateMembershipPrice(m.id, 'verificationQuestion', e.target.value)} 
                                                            />
                                                            {formData.registrationType === 'team' && (
                                                                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '4px'}}>
                                                                    <div>
                                                                        <label style={{fontSize: '11px', color: 'rgba(0,0,0,0.5)'}}>Min Team Size (This Ticket)</label>
                                                                        <input type="number" className="input-field" style={{padding: '8px 12px', fontSize: '13px'}} value={m.minTeamSize || 1} min="1" onChange={(e) => updateMembershipPrice(m.id, 'minTeamSize', parseInt(e.target.value))} />
                                                                    </div>
                                                                    <div>
                                                                        <label style={{fontSize: '11px', color: 'rgba(0,0,0,0.5)'}}>Max Team Size (This Ticket)</label>
                                                                        <input type="number" className="input-field" style={{padding: '8px 12px', fontSize: '13px'}} value={m.maxTeamSize || formData.teamSizeMax || 4} min="1" onChange={(e) => updateMembershipPrice(m.id, 'maxTeamSize', parseInt(e.target.value))} />
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                                {formData.membershipPricing?.length === 0 && (
                                                    <div style={{textAlign: 'center', padding: '20px', color: 'var(--host-text-muted)', fontSize: '13px', fontStyle: 'italic'}}>No membership categories added yet.</div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Dynamic Coupons & Promo Codes Section */}
                                        <div className="membership-pricing-section" style={{background: 'rgba(139, 90, 43, 0.05)', padding: '24px', borderRadius: '24px', border: '1px dashed rgba(139, 90, 43, 0.2)', marginTop: '8px'}}>
                                            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px'}}>
                                                <h3 style={{fontSize: '16px', margin: 0, color: 'var(--host-brown-primary)', display: 'flex', alignItems: 'center', gap: '8px'}}>
                                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>
                                                    Event Coupons & Promo Codes
                                                </h3>
                                                <button onClick={addCoupon} style={{background: 'var(--host-brown-primary)', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '100px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer'}}>+ Add Coupon</button>
                                            </div>
                                            <p style={{fontSize: '13px', color: 'var(--host-text-muted)', marginBottom: '16px'}}>Create promo codes to offer discounts (e.g. 100% off or flat discount) with a redemption limit.</p>
                                            
                                            <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
                                                {formData.coupons?.map((c) => {
                                                    const codeErr = formErrors[`coupon_code_${c.id}`];
                                                    const valErr = formErrors[`coupon_value_${c.id}`];
                                                    return (
                                                        <div key={c.id} style={{display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px', background: 'white', borderRadius: '16px', border: '1px solid rgba(0,0,0,0.05)'}}>
                                                            <div style={{display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 1fr 40px', gap: '12px', alignItems: 'center'}}>
                                                                <div>
                                                                    <label style={{fontSize: '11px', color: 'rgba(0,0,0,0.4)', fontWeight: '600', textTransform: 'uppercase', display: 'block', marginBottom: '4px'}}>Coupon Code <span className="required-indicator">*</span></label>
                                                                    <input id={`input-coupon_code_${c.id}`} type="text" className={`input-field ${codeErr ? 'input-error' : ''}`} style={{padding: '10px 14px', fontSize: '13px', textTransform: 'uppercase'}} placeholder="e.g. VIPFREE" value={c.code} onChange={(e) => updateCoupon(c.id, 'code', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
                                                                    {codeErr && <InlineError message={codeErr} />}
                                                                </div>
                                                                <div>
                                                                    <label style={{fontSize: '11px', color: 'rgba(0,0,0,0.4)', fontWeight: '600', textTransform: 'uppercase', display: 'block', marginBottom: '4px'}}>Discount Type</label>
                                                                    <SmoothSelect
                                                                        className="compact"
                                                                        value={c.discountType}
                                                                        onChange={(val) => updateCoupon(c.id, 'discountType', val)}
                                                                        options={[
                                                                            { value: 'percentage', label: 'Percentage (%)' },
                                                                            { value: 'flat', label: 'Flat Price (₹)' },
                                                                        ]}
                                                                    />
                                                                </div>
                                                                <div>
                                                                    <label style={{fontSize: '11px', color: 'rgba(0,0,0,0.4)', fontWeight: '600', textTransform: 'uppercase', display: 'block', marginBottom: '4px'}}>Value <span className="required-indicator">*</span></label>
                                                                    <input id={`input-coupon_value_${c.id}`} type="number" className={`input-field ${valErr ? 'input-error' : ''}`} style={{padding: '10px 14px', fontSize: '13px'}} placeholder="e.g. 100" value={c.discountValue} onChange={(e) => updateCoupon(c.id, 'discountValue', Number(e.target.value))} />
                                                                    {valErr && <InlineError message={valErr} />}
                                                                </div>
                                                                <div>
                                                                    <label style={{fontSize: '11px', color: 'rgba(0,0,0,0.4)', fontWeight: '600', textTransform: 'uppercase', display: 'block', marginBottom: '4px'}}>Max Redemptions</label>
                                                                    <input type="number" className="input-field" style={{padding: '10px 14px', fontSize: '13px'}} placeholder="e.g. 10" value={c.maxUses} onChange={(e) => updateCoupon(c.id, 'maxUses', Number(e.target.value))} />
                                                                </div>
                                                                <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
                                                                    <label style={{fontSize: '11px', color: 'rgba(0,0,0,0.4)', fontWeight: '600', textTransform: 'uppercase', display: 'block', marginBottom: '4px'}}>Delete</label>
                                                                    <button onClick={() => removeCoupon(c.id)} style={{background: 'none', border: 'none', color: '#E05252', cursor: 'pointer', fontSize: '20px', padding: '4px 0'}}>×</button>
                                                                </div>
                                                            </div>
                                                            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.02)', padding: '8px 12px', borderRadius: '8px'}}>
                                                                <span style={{fontSize: '12px', color: 'rgba(0,0,0,0.5)'}}>
                                                                    Redeemed: <strong>{c.usesCount || 0}</strong> / {c.maxUses || '∞'} times
                                                                </span>
                                                                <label style={{display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer'}}>
                                                                    Active:
                                                                    <input type="checkbox" checked={c.active !== false} onChange={(e) => updateCoupon(c.id, 'active', e.target.checked)} />
                                                                </label>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                                {formData.coupons?.length === 0 && (
                                                    <div style={{textAlign: 'center', padding: '20px', color: 'var(--host-text-muted)', fontSize: '13px', fontStyle: 'italic'}}>No coupons added yet. Click "+ Add Coupon" to create one.</div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {step === 4 && (
                        <div className="step-4-content">
                            <div className="grid-3-col">
                                <div className={`selection-card settings-card ${formData.approvalRequired ? 'active' : ''}`} onClick={() => handleToggle('approvalRequired')}>
                                    <div className="card-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg></div>
                                    <h4>Approval Required</h4><p>Manually approve registrations</p>
                                </div>
                                <div className={`selection-card settings-card ${formData.feedbackForm ? 'active' : ''}`} onClick={() => handleToggle('feedbackForm')}>
                                    <div className="card-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></div>
                                    <h4>Feedback Form</h4><p>Collect post-event feedback</p>
                                </div>
                                <div className={`selection-card settings-card ${formData.seatPicker ? 'active' : ''}`} onClick={() => handleToggle('seatPicker')}>
                                    <div className="card-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 18H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2z"/><path d="M8 18v3"/><path d="M16 18v3"/><path d="M3 11h18"/></svg></div>
                                    <h4>Seat Picker</h4><p>Let users pick seats</p>
                                </div>
                                <div className={`selection-card settings-card ${formData.qrScanning ? 'active' : ''}`} onClick={() => handleToggle('qrScanning')}>
                                    <div className="card-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3z"/><path d="M18 14h3v3h-3z"/><path d="M14 18h3v3h-3z"/><path d="M18 18h3v3h-3z"/></svg></div>
                                    <h4>QR Scanning</h4><p>Enable check-in scans</p>
                                </div>
                                <div className={`selection-card settings-card ${formData.foodEnabled ? 'active' : ''}`} onClick={() => handleToggle('foodEnabled')}>
                                    <div className="card-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/></svg></div>
                                    <h4>Food Coupons</h4><p>Enable meal distribution</p>
                                </div>
                                <div className={`selection-card settings-card ${formData.vehicleEnabled ? 'active' : ''}`} onClick={() => handleToggle('vehicleEnabled')}>
                                    <div className="card-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 17h14M5 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm14 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5 17l1.5-7h11L19 17M6.5 10l1-3h9l1 3"/></svg></div>
                                    <h4>Parking Access</h4><p>Vehicle entry management</p>
                                </div>
                            </div>
                            
                            {(formData.foodEnabled || formData.vehicleEnabled) && (
                                <div className="advanced-settings-panel" style={{marginTop: '32px', padding: '32px', background: 'rgba(139, 90, 43, 0.05)', borderRadius: '24px', border: '1px dashed rgba(139, 90, 43, 0.2)'}}>
                                    <h3 style={{fontSize: '18px', marginBottom: '24px', color: 'var(--host-brown-primary)'}}>Service Configuration</h3>
                                    <div className="grid-2-col">
                                        {formData.foodEnabled && (
                                            <div className="precision-section">
                                                <label className="input-label">Food Options (Comma separated) <span className="required-indicator">*</span></label>
                                                <input 
                                                    id="input-foodOptions"
                                                    type="text" 
                                                    name="foodOptions" 
                                                    className={`input-field ${formErrors.foodOptions ? 'input-error' : ''}`} 
                                                    placeholder="Veg, Non-Veg, Jain" 
                                                    value={formData.foodOptions || ''} 
                                                    onChange={handleInputChange} 
                                                />
                                                {formErrors.foodOptions && <InlineError message={formErrors.foodOptions} />}
                                            </div>
                                        )}
                                        {formData.vehicleEnabled && (
                                            <div className="precision-section">
                                                <label className="input-label">Parking Instructions <span className="required-indicator">*</span></label>
                                                <input 
                                                    id="input-parkingInstructions"
                                                    type="text" 
                                                    name="parkingInstructions" 
                                                    className={`input-field ${formErrors.parkingInstructions ? 'input-error' : ''}`} 
                                                    placeholder="Security gate will scan pass" 
                                                    value={formData.parkingInstructions || ''} 
                                                    onChange={handleInputChange} 
                                                />
                                                {formErrors.parkingInstructions && <InlineError message={formErrors.parkingInstructions} />}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className="community-section">
                                <h3>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                                    Community & Support
                                </h3>
                                <div className="precision-section" style={{marginBottom: '20px'}}>
                                    <label className="input-label">Official WhatsApp Group Link</label>
                                    <input 
                                        type="url" 
                                        name="whatsappGroup" 
                                        className="input-field" 
                                        style={{background: 'white'}}
                                        placeholder="https://chat.whatsapp.com/..." 
                                        value={formData.whatsappGroup || ''} 
                                        onChange={handleInputChange} 
                                    />
                                    <p style={{fontSize: '12px', opacity: 0.6, margin: 0}}>This link will be shown to students immediately after they register successfully.</p>
                                </div>

                                <div className="precision-section" style={{marginBottom: 0}}>
                                    <label className="input-label">Queries? (Contact Details)</label>
                                    <p style={{fontSize: '12px', opacity: 0.6, margin: '0 0 4px 0'}}>Add up to 2 people for students to reach out to for queries.</p>
                                    
                                    <div className="grid-2-col" style={{marginBottom: 0}}>
                                        {(formData.contactPersons || [{name:'', phone:'', email:''}, {name:'', phone:'', email:''}]).map((person, idx) => {
                                            const nameErr = formErrors[`contact_name_${idx}`];
                                            const phoneErr = formErrors[`contact_phone_${idx}`];
                                            const emailErr = formErrors[`contact_email_${idx}`];
                                            return (
                                                <div key={idx} className="contact-card">
                                                    <div>
                                                        <label className="contact-field-label">
                                                            Person {idx + 1} Name {idx === 0 && <span className="required-indicator">*</span>}
                                                        </label>
                                                        <input 
                                                            id={`input-contact_name_${idx}`}
                                                            type="text" 
                                                            className={`contact-input ${nameErr ? 'input-error' : ''}`} 
                                                            placeholder="Name" 
                                                            value={person.name} 
                                                            onChange={(e) => {
                                                                const newContacts = [...(formData.contactPersons || [{name:'', phone:'', email:''}, {name:'', phone:'', email:''}]).map(c => ({...c}))];
                                                                newContacts[idx].name = e.target.value;
                                                                setFormData(prev => ({...prev, contactPersons: newContacts}));
                                                                clearFieldError(`contact_name_${idx}`);
                                                            }} 
                                                        />
                                                        {nameErr && <InlineError message={nameErr} />}
                                                    </div>
                                                    <div>
                                                        <label className="contact-field-label">
                                                            Phone Number {idx === 0 ? <span className="required-indicator">*</span> : '(Optional)'}
                                                        </label>
                                                        <input 
                                                            id={`input-contact_phone_${idx}`}
                                                            type="text" 
                                                            maxLength={10}
                                                            className={`contact-input ${phoneErr ? 'input-error' : ''}`} 
                                                            placeholder="e.g. 9876543210" 
                                                            value={person.phone} 
                                                            onChange={(e) => {
                                                                const newContacts = [...(formData.contactPersons || [{name:'', phone:'', email:''}, {name:'', phone:'', email:''}]).map(c => ({...c}))];
                                                                newContacts[idx].phone = e.target.value.replace(/\D/g, '');
                                                                setFormData(prev => ({...prev, contactPersons: newContacts}));
                                                                clearFieldError(`contact_phone_${idx}`);
                                                            }} 
                                                        />
                                                        {phoneErr && <InlineError message={phoneErr} />}
                                                    </div>
                                                    <div>
                                                         <label className="contact-field-label">
                                                             Email {idx === 0 ? <span className="required-indicator">*</span> : '(Optional)'}
                                                         </label>
                                                         <input 
                                                             id={`input-contact_email_${idx}`}
                                                             type="email" 
                                                             className={`contact-input ${emailErr ? 'input-error' : ''}`} 
                                                             placeholder="e.g. queries@college.edu" 
                                                             value={person.email || ''} 
                                                             onChange={(e) => {
                                                                 const newContacts = [...(formData.contactPersons || [{name:'', phone:'', email:''}, {name:'', phone:'', email:''}]).map(c => ({...c}))];
                                                                 newContacts[idx].email = e.target.value;
                                                                 setFormData(prev => ({...prev, contactPersons: newContacts}));
                                                                 clearFieldError(`contact_email_${idx}`);
                                                             }} 
                                                         />
                                                         {emailErr && <InlineError message={emailErr} />}
                                                     </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 5 && (
                        <div className="step-5-content">
                            <div className="questions-card-row">
                                <div className="precision-section">
                                    <div className="questions-card-header">
                                        <div className="questions-card-icon">
                                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
                                        </div>
                                        <h4 className="questions-card-title">Member Questions</h4>
                                    </div>
                                    <p className="questions-card-sub">Asked for each participant</p>

                                    {formData.customQuestions?.length > 0 && (
                                        <div className="questions-mini-list">
                                            {formData.customQuestions.map(q => (
                                                <div key={q.id} className="questions-mini-item">
                                                    <span>{q.text || 'Untitled question'}<span className="qtype-badge">{q.type}</span></span>
                                                    <button onClick={() => removeCustomQuestion(q.id)} style={{background: 'none', border: 'none', color: '#E05252', cursor: 'pointer', fontSize: '16px'}}>×</button>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <div className="dashed-dropzone" onClick={() => openQuestionModal('member')} style={{cursor: 'pointer'}}>
                                        <div className="plus-circle">+</div>
                                        <span style={{fontWeight: '700', color: 'var(--host-brown-primary)'}}>Add Question</span>
                                    </div>
                                </div>

                                <div className="precision-section">
                                    <div className="questions-card-header">
                                        <div className="questions-card-icon">
                                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                                        </div>
                                        <h4 className="questions-card-title">Feedback Questions</h4>
                                    </div>
                                    <p className="questions-card-sub">Collect event feedback</p>

                                    {formData.feedbackQuestions?.length > 0 && (
                                        <div className="questions-mini-list">
                                            {formData.feedbackQuestions.map(q => (
                                                <div key={q.id} className="questions-mini-item">
                                                    <span>{q.text || 'Untitled question'}<span className="qtype-badge">{q.type}</span></span>
                                                    <button onClick={() => removeFeedbackQuestion(q.id)} style={{background: 'none', border: 'none', color: '#E05252', cursor: 'pointer', fontSize: '16px'}}>×</button>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    <div className="dashed-dropzone" onClick={() => openQuestionModal('feedback')} style={{cursor: 'pointer'}}>
                                        <div className="plus-circle">+</div>
                                        <span style={{fontWeight: '700', color: 'var(--host-brown-primary)'}}>Add Question</span>
                                    </div>
                                </div>
                            </div>

                            {questionModal && createPortal(
                                <div className="hc-modal-overlay" onClick={closeQuestionModal}>
                                    <div className="hc-modal-container" onClick={(e) => e.stopPropagation()}>
                                        <button className="hc-modal-close" onClick={closeQuestionModal}>×</button>
                                        <h3 className="hc-modal-title">Add New Question</h3>
                                        <p className="hc-modal-subtitle">Asked for each participant</p>

                                        <label className="hc-modal-label">Question Type</label>
                                        <div className="hc-qtype-row">
                                            <div className={`hc-qtype-card ${modalQType === 'text' ? 'active' : ''}`} onClick={() => setModalQType('text')}>
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="17" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="17" y1="18" x2="3" y2="18"/></svg>
                                                Text
                                            </div>
                                            <div className={`hc-qtype-card ${modalQType === 'multiple-choice' ? 'active' : ''}`} onClick={() => setModalQType('multiple-choice')}>
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><path d="M13 6h8M13 18h8"/></svg>
                                                Multiple Choice
                                            </div>
                                            <div className={`hc-qtype-card ${modalQType === 'rating' ? 'active' : ''}`} onClick={() => setModalQType('rating')}>
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                                                Rating
                                            </div>
                                        </div>

                                        <label className="hc-modal-label">Question Text</label>
                                        <textarea
                                            className="hc-modal-textarea"
                                            placeholder="Enter your question here..."
                                            value={modalQText}
                                            onChange={(e) => setModalQText(e.target.value)}
                                            autoFocus
                                        />

                                        <div className="hc-modal-footer">
                                            <button className="hc-modal-cancel" onClick={closeQuestionModal}>Cancel</button>
                                            <button className="hc-modal-add" onClick={confirmAddQuestion} disabled={!modalQText.trim()}>Add Question</button>
                                        </div>
                                    </div>
                                </div>,
                                document.body
                            )}

                            {(formData.customQuestions?.length > 0 || formData.feedbackQuestions?.length > 0) && (
                            <div className="grid-2-col" style={{marginTop: '24px'}}>
                                <div className="precision-section" style={{minHeight: '300px', gridColumn: 'span 2'}}>
                                    <div className="form-section-title">
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{marginRight: '8px'}}>
                                            <path d="M9 11L12 14L22 4" stroke="#8B5A2B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                            <path d="M21 12V19C21 20.1046 20.1046 21 19 21H5C3.89543 21 3 20.1046 3 19V5C3 3.89543 3.89543 3 5 3H16" stroke="#8B5A2B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                        </svg>
                                        Advanced Question Settings
                                    </div>
                                    <p style={{fontSize: '14px', color: 'var(--host-text-muted)', marginBottom: '28px'}}>Fine-tune visibility, smart logic and answer options for your registration and feedback questions.</p>
                                    
                                    {formData.customQuestions?.length > 0 && (
                                        <div style={{marginBottom: formData.feedbackQuestions?.length > 0 ? '32px' : '0'}}>
                                            <div style={{marginBottom: '16px'}}>
                                                <h3 style={{fontSize: '18px', fontWeight: '700', color: '#1A1A1A', margin: '0 0 4px 0'}}>Member Questions</h3>
                                                <p style={{fontSize: '13px', color: 'var(--host-text-muted)', margin: 0}}>Configure registration questions asked to each participant.</p>
                                            </div>
                                            
                                            <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
                                                {formData.customQuestions.map((q, idx) => (
                                                    <QuestionSettingsCard
                                                        key={q.id}
                                                        q={q}
                                                        idx={idx}
                                                        updateQuestion={updateCustomQuestion}
                                                        removeQuestion={removeCustomQuestion}
                                                        allQuestions={formData.customQuestions || []}
                                                        formData={formData}
                                                        formErrors={formErrors}
                                                        errorPrefix="custom"
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {formData.customQuestions?.length > 0 && formData.feedbackQuestions?.length > 0 && (
                                        <hr style={{border: 'none', borderTop: '1px solid rgba(139, 90, 43, 0.15)', margin: '0 0 32px 0'}} />
                                    )}

                                    {formData.feedbackQuestions?.length > 0 && (
                                        <div>
                                            <div style={{marginBottom: '16px'}}>
                                                <h3 style={{fontSize: '18px', fontWeight: '700', color: '#1A1A1A', margin: '0 0 4px 0'}}>Feedback Questions</h3>
                                                <p style={{fontSize: '13px', color: 'var(--host-text-muted)', margin: 0}}>Configure questions shown after the event for collecting participant feedback.</p>
                                            </div>
                                            
                                            <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
                                                {formData.feedbackQuestions.map((q, idx) => (
                                                    <QuestionSettingsCard
                                                        key={q.id}
                                                        q={q}
                                                        idx={idx}
                                                        updateQuestion={updateFeedbackQuestion}
                                                        removeQuestion={removeFeedbackQuestion}
                                                        allQuestions={formData.feedbackQuestions || []}
                                                        formData={formData}
                                                        formErrors={formErrors}
                                                        errorPrefix="feedback"
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                            )}
                        </div>
                    )}
                </div>

                {step === 1 && (
                    <aside className="form-right">
                        <div id="input-category" className="category-sidebar">
                            <div className="form-section-title" style={{marginBottom: '24px'}}>
                                <img src={tagIcon} alt="" width="20" style={{opacity: 0.6}} /> Category <span className="required-indicator">*</span>
                            </div>
                            <div className="category-list">{categories.map(cat => (<div key={cat} className={`category-item ${formData.category === cat ? 'active' : ''}`} onClick={() => handleSelect('category', cat)}>{cat}</div>))}</div>
                            {formErrors.category && <InlineError message={formErrors.category} />}
                        </div>
                    </aside>
                )}
            </main>

            <footer className="action-bar">
                <div style={{display: 'flex', gap: '16px'}}>
                    <button className="footer-btn save-draft-btn" onClick={handleSaveDraft}>Save Draft</button>
                    {eventId && (
                        <button 
                            className="footer-btn delete-btn" 
                            onClick={handleDeleteEvent}
                            style={{background: '#E05252', color: 'white', borderColor: '#E05252'}}
                        >
                            Delete Event
                        </button>
                    )}
                </div>
                <div style={{marginLeft: 'auto', display: 'flex', gap: '16px'}}>
                    {step > 1 && <button className="footer-btn back-btn" onClick={handlePrevStep}>Back</button>}
                    {step < 5 ? (
                        <button className="footer-btn continue-btn" onClick={handleNextStep}> Continue <div className="btn-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><path d="M12 5L19 12L12 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg></div> </button>
                    ) : (
                        <button className="footer-btn continue-btn launch-event-btn" onClick={handleLaunchEvent} disabled={loading}>
                            {loading ? "Processing..." : (eventId ? "Update Event" : "Launch Event")}
                            {!loading && (
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>
                            )}
                        </button>
                    )}
                </div>
            </footer>
            </div>
        </div>
    );
};

export default HostCreate;