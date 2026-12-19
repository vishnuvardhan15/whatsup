import React,{ useEffect} from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { MdCheckCircle, MdError, MdWarning, MdInfo } from 'react-icons/md';
import { IoClose } from 'react-icons/io5';

import { hideAlert } from '../store/alertSlice'

import css from './Alert.module.css';

const ICONS = {
    success: MdCheckCircle,
    error: MdError,
    warning: MdWarning,
    info: MdInfo
};

const DURATION = 3500;

export default function Alert() {
    const dispatch = useDispatch();
    const { isOpen, message, type, id } = useSelector(state => state.alert);

    useEffect(() => {
        if (!isOpen) return;

        const timer = setTimeout(() => {
            dispatch(hideAlert());
        }, DURATION);
        return () => clearTimeout(timer);
    }, [isOpen, id, dispatch]);

    if (!isOpen) return null;

    const Icon = ICONS[type] || MdInfo;

    return (
        <div
            key={id}
            className={`${css.alert} ${css[type] || ''}`}
            role={type === 'error' ? 'alert' : 'status'}
        >
            <Icon className={css.icon} />
            <span className={css.message}>{message}</span>
            <button
                className={css.close}
                onClick={() => dispatch(hideAlert())}
                aria-label="Close"
            >
                <IoClose />
            </button>
            <span
                className={css.progress}
                style={{ animationDuration: `${DURATION}ms` }}
            />
        </div>
    );
}
