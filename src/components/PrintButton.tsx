'use client';
export const PrintButton = ({ label }: { label: string }) => <button type="button" className="link-btn no-print" onClick={() => window.print()}>{label}</button>;
