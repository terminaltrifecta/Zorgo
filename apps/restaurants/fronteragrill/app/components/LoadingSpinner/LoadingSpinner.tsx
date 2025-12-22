import React from 'react';
import './LoadingSpinner.css';

const LoadingSpinner = () => {
    return (
        <div className="spinner-container">
            <div className="spinner"></div>
            <div className="loading-text">Loading</div>
        </div>
    );
};

export default LoadingSpinner;


