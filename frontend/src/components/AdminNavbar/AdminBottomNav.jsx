import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import './AdminBottomNav.css';

import AdminHomeNav from '../../assets/AdminHomeNav.svg';
import AdminHostNav from '../../assets/AdminHostNav.svg';
import AdminHubNav from '../../assets/AdminHubNav.svg';
import AdminTransactionNav from '../../assets/AdminTransactionNav.svg';

const AdminBottomNav = () => {
    const location = useLocation();
    const currentPath = location?.pathname || '';

    const navItems = [
        { name: 'Home', path: '/', icon: AdminHomeNav },
        { name: 'Host', path: '/host/manage', icon: AdminHostNav },
        { name: 'Transactions', path: '/transactions', icon: AdminTransactionNav },
        { name: 'Hub', path: '/hub', icon: AdminHubNav },
    ];

    const isItemActive = (itemPath) => {
        if (itemPath === '/') {
            return ['/', '/admin', '/god-mode', '/master/console'].includes(currentPath);
        }
        return currentPath.startsWith(itemPath);
    };

    return (
        <nav className="bottom-nav">
            <div className="bottom-nav-container">
                {navItems.map((item) => {
                    const active = isItemActive(item.path);
                    return (
                        <NavLink
                            key={item.name}
                            to={item.path}
                            data-name={item.name}
                            className={`bottom-nav-item ${active ? 'active' : ''}`}
                            end={item.path === '/'}
                        >
                            <div className="icon-wrapper">
                                <img
                                    src={item.icon}
                                    alt={item.name}
                                    className="nav-icon"
                                />

                                {active && (
                                    <div className="active-indicator" />
                                )}
                            </div>
                        </NavLink>
                    );
                })}
            </div>
        </nav>
    );
};

export default AdminBottomNav;