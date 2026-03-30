import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Employee, Store, EmploymentType, PayType, SkillLevel, StaffStatus, Department, CommissionType } from '../types';
import { UserPlus, Search, User, Briefcase, MapPin, BadgeCheck, Shield, Users, Edit2, X, Save, HandCoins, Phone, Mail, Calendar, Clock, IndianRupee, Star, Building2, CreditCard, FileText, Award, ChevronRight, Eye, EyeOff, Send, Copy, RefreshCw, Trash2, KeyRound, Upload, Loader2, Image, File, AlertTriangle, UserX, Grid2X2, Columns3, ArrowLeft, Wand2 } from 'lucide-react';
import { useToast } from '../src/contexts/ToastContext';
import StaffQuickRegister from './StaffQuickRegister';

interface Invitation {
  id: string;
  email: string;
  designation?: string;
  department?: string;
  employmentType?: string;
  status: string;
  invitedBy: string;
  invitedByName?: string;
  token: string;
  createdAt: string;
  expiresAt: string;
  storeId?: string;
  storeName?: string;
}

interface StaffManagementProps {
  staff: Employee[];
  stores: Store[];
  onAddStaff: (employee: Employee) => void;
  onUpdateStaff?: (employee: Employee) => void;
  initialSelectedEmployee?: Employee | null;
  onClearInitialSelection?: () => void;
  currentUser?: { id: string; name: string; businessId?: string };
}

const EMPLOYMENT_TYPES: { value: EmploymentType; label: string }[] = [
  { value: 'full_time', label: 'Full Time' },
  { value: 'part_time', label: 'Part Time' },
  { value: 'contract', label: 'Contract' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'intern', label: 'Intern' },
  { value: 'trainee', label: 'Trainee' },
];

const PAY_TYPES: { value: PayType; label: string }[] = [
  { value: 'monthly', label: 'Monthly Salary' },
  { value: 'daily', label: 'Daily Rate' },
  { value: 'hourly', label: 'Hourly Rate' },
  { value: 'commission_only', label: 'Commission Only' },
];

const SKILL_LEVELS: { value: SkillLevel; label: string }[] = [
  { value: 'learning', label: 'Learning' },
  { value: 'basic', label: 'Basic' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
  { value: 'expert', label: 'Expert' },
  { value: 'master', label: 'Master' },
];

const STAFF_STATUSES: { value: StaffStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'on_leave', label: 'On Leave' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'probation', label: 'Probation' },
  { value: 'terminated', label: 'Terminated' },
];

const DEPARTMENTS: { value: Department; label: string }[] = [
  { value: 'hair', label: 'Hair' },
  { value: 'beauty', label: 'Beauty' },
  { value: 'spa', label: 'Spa' },
  { value: 'reception', label: 'Reception' },
  { value: 'management', label: 'Management' },
  { value: 'housekeeping', label: 'Housekeeping' },
  { value: 'other', label: 'Other' },
];

const COMMISSION_TYPES: { value: CommissionType; label: string }[] = [
  { value: 'percentage_of_service', label: 'Percentage of Service' },
  { value: 'flat_per_service', label: 'Flat per Service' },
  { value: 'tiered', label: 'Tiered' },
  { value: 'hybrid', label: 'Hybrid' },
];

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

type FormTab = 'basic' | 'employment' | 'schedule' | 'compensation' | 'banking' | 'documents';

interface StaffFormData {
  employeeCode: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  phone: string;
  designation: string;
  department: Department;
  employmentType: EmploymentType;
  hireDate: string;
  confirmationDate: string;
  probationEndDate: string;
  terminationDate: string;
  terminationReason: string;
  reportsTo: string;
  defaultShiftStart: string;
  defaultShiftEnd: string;
  weeklyOffDays: string[];
  specializations: string;
  skillLevel: SkillLevel;
  certifications: string;
  payType: PayType;
  baseSalary: string;
  hourlyRate: string;
  dailyRate: string;
  commissionEnabled: boolean;
  commissionPercentage: string;
  commissionType: CommissionType;
  commissionTarget: string;
  commissionMode: 'off' | 'flat' | 'target';
  commissionRateAboveTarget: string;
  commissionRateBelowTarget: string;
  revenueSharePercentage: string;
  tipEligible: boolean;
  tipPoolParticipant: boolean;
  bankName: string;
  bankAccountNumber: string;
  bankIfscCode: string;
  bankAccountHolderName: string;
  resumeUrl: string;
  idProofUrl: string;
  addressProofUrl: string;
  photoUrl: string;
  status: StaffStatus;
  cashAdvanceLimit: string;
  primaryStoreId: string;
  canOpenStore: boolean;
  canCloseStore: boolean;
}

const initialFormData: StaffFormData = {
  employeeCode: '',
  firstName: '',
  lastName: '',
  displayName: '',
  email: '',
  phone: '',
  designation: '',
  department: 'hair',
  employmentType: 'full_time',
  hireDate: '',
  confirmationDate: '',
  probationEndDate: '',
  terminationDate: '',
  terminationReason: '',
  reportsTo: '',
  defaultShiftStart: '09:00',
  defaultShiftEnd: '18:00',
  weeklyOffDays: [],
  specializations: '',
  skillLevel: 'intermediate',
  certifications: '',
  payType: 'monthly',
  baseSalary: '',
  hourlyRate: '',
  dailyRate: '',
  commissionEnabled: true,
  commissionPercentage: '',
  productCommissionPercentage: '',
  commissionType: 'percentage_of_service',
  commissionTarget: '',
  commissionMode: 'off',
  commissionRateAboveTarget: '',
  commissionRateBelowTarget: '',
  revenueSharePercentage: '',
  tipEligible: true,
  tipPoolParticipant: false,
  bankName: '',
  bankAccountNumber: '',
  bankIfscCode: '',
  bankAccountHolderName: '',
  resumeUrl: '',
  idProofUrl: '',
  addressProofUrl: '',
  photoUrl: '',
  status: 'active',
  cashAdvanceLimit: '',
  primaryStoreId: '',
  canOpenStore: false,
  canCloseStore: false,
};

export const StaffManagement: React.FC<StaffManagementProps> = ({ staff, stores, onAddStaff, onUpdateStaff, initialSelectedEmployee, onClearInitialSelection, currentUser }) => {
  const toast = useToast();
  const [isAddMode, setIsAddMode] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterByStore, setFilterByStore] = useState<string>('');
  const [filterByManager, setFilterByManager] = useState(false);
  const [activeTab, setActiveTab] = useState<FormTab>('basic');
  const [formData, setFormData] = useState<StaffFormData>(initialFormData);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [viewingEmployee, setViewingEmployee] = useState<Employee | null>(null);

  // Onboarding mode state
  const [onboardingMode, setOnboardingMode] = useState<'quick' | 'invite' | 'wizard'>('quick');
  const [tempPassword, setTempPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pendingInvitations, setPendingInvitations] = useState<Invitation[]>([]);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  // Real-time validation state
  const [emailError, setEmailError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [isValidatingEmail, setIsValidatingEmail] = useState(false);
  const [isValidatingPhone, setIsValidatingPhone] = useState(false);
  const emailValidationTimeout = useRef<NodeJS.Timeout | null>(null);
  const phoneValidationTimeout = useRef<NodeJS.Timeout | null>(null);

  // View mode state
  const [viewMode, setViewMode] = useState<'grid' | 'hierarchy'>('grid');
  const [millerSelectedStoreId, setMillerSelectedStoreId] = useState<string | null>(null);
  const [millerSelectedEmployee, setMillerSelectedEmployee] = useState<Employee | null>(null);
  const [millerMobileColumn, setMillerMobileColumn] = useState<'stores' | 'staff' | 'detail'>('stores');

  // File upload state
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [uploadingIdProof, setUploadingIdProof] = useState(false);
  const [uploadingAddressProof, setUploadingAddressProof] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const resumeInputRef = useRef<HTMLInputElement>(null);
  const idProofInputRef = useRef<HTMLInputElement>(null);
  const addressProofInputRef = useRef<HTMLInputElement>(null);

  // Deactivation/Termination state
  const [showDeactivateModal, setShowDeactivateModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deactivateAction, setDeactivateAction] = useState<'inactive' | 'terminated'>('inactive');
  const [deactivateReason, setDeactivateReason] = useState('');
  const [isDeactivating, setIsDeactivating] = useState(false);

  // File upload handlers
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Invalid File', 'Please upload an image file (JPEG, PNG, GIF, or WebP)');
      return;
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File Too Large', 'Maximum file size is 5MB');
      return;
    }

    setUploadingPhoto(true);
    try {
      const formDataUpload = new FormData();
      formDataUpload.append('photo', file);

      const response = await fetch('/api/upload/photo', {
        method: 'POST',
        body: formDataUpload,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }

      const data = await response.json();
      setFormData(prev => ({ ...prev, photoUrl: data.data.url }));
      toast.success('Photo Uploaded', 'Profile photo uploaded successfully');
    } catch (error) {
      console.error('Photo upload error:', error);
      toast.error('Upload Failed', error instanceof Error ? error.message : 'Failed to upload photo');
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleDocumentUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'resumeUrl' | 'idProofUrl' | 'addressProofUrl',
    setLoading: (loading: boolean) => void,
    inputRef: React.RefObject<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type (images + PDF)
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Invalid File', 'Please upload an image (JPEG, PNG, GIF, WebP) or PDF file');
      return;
    }

    // Validate file size (10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File Too Large', 'Maximum file size is 10MB');
      return;
    }

    setLoading(true);
    try {
      const formDataUpload = new FormData();
      formDataUpload.append('document', file);

      const response = await fetch('/api/upload/document', {
        method: 'POST',
        body: formDataUpload,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Upload failed');
      }

      const data = await response.json();
      setFormData(prev => ({ ...prev, [field]: data.data.url }));
      toast.success('Document Uploaded', 'Document uploaded successfully');
    } catch (error) {
      console.error('Document upload error:', error);
      toast.error('Upload Failed', error instanceof Error ? error.message : 'Failed to upload document');
    } finally {
      setLoading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const removeFile = async (field: 'photoUrl' | 'resumeUrl' | 'idProofUrl' | 'addressProofUrl') => {
    const url = formData[field];
    if (url && url.startsWith('/uploads/')) {
      try {
        await fetch('/api/upload/file', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url }),
        });
      } catch (error) {
        console.error('Failed to delete file:', error);
      }
    }
    setFormData(prev => ({ ...prev, [field]: '' }));
  };

  // Reference to track if we've processed the initial selection
  const hasProcessedInitialSelection = useRef(false);

  const getStoreName = (storeId?: string) => {
    if (!storeId) return 'Unassigned';
    return stores.find(s => s.id === storeId || s.storeId === storeId)?.name || 'Unknown Store';
  };

  // Generate a strong random password
  const generatePassword = () => {
    const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lower = 'abcdefghijklmnopqrstuvwxyz';
    const numbers = '0123456789';
    const special = '!@#$%^&*';
    const all = upper + lower + numbers + special;

    let password = '';
    password += upper[Math.floor(Math.random() * upper.length)];
    password += lower[Math.floor(Math.random() * lower.length)];
    password += numbers[Math.floor(Math.random() * numbers.length)];
    password += special[Math.floor(Math.random() * special.length)];

    for (let i = 4; i < 12; i++) {
      password += all[Math.floor(Math.random() * all.length)];
    }

    // Shuffle the password
    const shuffled = password.split('').sort(() => Math.random() - 0.5).join('');
    setTempPassword(shuffled);
    setShowPassword(true);
  };

  // Validate password requirements
  const validatePassword = (pwd: string): { valid: boolean; errors: string[] } => {
    const errors: string[] = [];
    if (pwd.length < 8) errors.push('At least 8 characters');
    if (!/[A-Z]/.test(pwd)) errors.push('One uppercase letter');
    if (!/[a-z]/.test(pwd)) errors.push('One lowercase letter');
    if (!/[0-9]/.test(pwd)) errors.push('One number');
    return { valid: errors.length === 0, errors };
  };

  // Fetch pending invitations
  const fetchInvitations = async () => {
    if (!currentUser?.businessId) return;
    try {
      const response = await fetch(`/api/staff/invitations?businessId=${currentUser.businessId}`);
      if (!response.ok) {
        throw new Error('Failed to load invitations');
      }
      const data = await response.json();
      setPendingInvitations(data.data || []);
    } catch (error) {
      console.error('Failed to fetch invitations:', error);
      toast.error('Unable to load invitations', 'Please check your connection and try again.');
    }
  };

  // Resend invitation
  const resendInvite = async (inviteId: string) => {
    if (!currentUser?.businessId) return;
    setInviteLoading(true);
    try {
      const response = await fetch(`/api/staff/invitations/${inviteId}/resend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId: currentUser.businessId })
      });
      if (!response.ok) {
        throw new Error('Failed to resend invitation');
      }
      const data = await response.json();
      await fetchInvitations();
      if (data.data?.inviteUrl) {
        await navigator.clipboard.writeText(data.data.inviteUrl);
        setCopiedUrl(inviteId);
        setTimeout(() => setCopiedUrl(null), 2000);
        toast.success('Invitation resent', 'The invite link has been copied to your clipboard.');
      } else {
        toast.success('Invitation resent', 'A new invitation has been sent.');
      }
    } catch (error) {
      console.error('Failed to resend invitation:', error);
      toast.error('Unable to resend invitation', 'Please try again in a few moments.');
    } finally {
      setInviteLoading(false);
    }
  };

  // Cancel invitation
  const cancelInvite = async (inviteId: string) => {
    if (!currentUser?.businessId) return;
    setInviteLoading(true);
    try {
      const response = await fetch(`/api/staff/invitations/${inviteId}?businessId=${currentUser.businessId}`, {
        method: 'DELETE'
      });
      if (!response.ok) {
        throw new Error('Failed to cancel invitation');
      }
      await fetchInvitations();
      toast.success('Invitation cancelled', 'The pending invitation has been removed.');
    } catch (error) {
      console.error('Failed to cancel invitation:', error);
      toast.error('Unable to cancel invitation', 'Please try again in a few moments.');
    } finally {
      setInviteLoading(false);
    }
  };

  // Copy invite URL to clipboard
  const copyInviteUrl = async (token: string, inviteId: string) => {
    const url = `${window.location.origin}?invite-token=${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(inviteId);
      setTimeout(() => setCopiedUrl(null), 2000);
    } catch (error) {
      console.error('Failed to copy URL:', error);
      toast.error('Unable to copy link', 'Please try copying the link manually.');
    }
  };

  // Format date for display
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  // Fetch invitations on mount and when currentUser changes
  useEffect(() => {
    if (currentUser?.businessId) {
      fetchInvitations();
    }
  }, [currentUser?.businessId]);

  const handleOpenAdd = () => {
    setEditingEmployee(null);
    setFormData(initialFormData);
    setActiveTab('basic');
    setOnboardingMode('quick');
    setTempPassword('');
    setShowPassword(false);
    setIsAddMode(true);
  };

  const handleOpenEdit = async (employee: Employee) => {
    setViewingEmployee(null);
    // Fetch fresh data to avoid stale designation/commission values
    let fresh = employee;
    try {
      const res = await fetch(`/api/staff/${employee.id || employee.staffId}?businessId=${currentUser?.businessId}`);
      if (res.ok) { const data = await res.json(); fresh = { ...employee, ...data }; }
    } catch {}
    setEditingEmployee(fresh);
    setFormData({
      employeeCode: fresh.employeeCode || '',
      firstName: fresh.firstName || '',
      lastName: fresh.lastName || '',
      displayName: fresh.displayName || fresh.name || '',
      email: fresh.email || '',
      phone: fresh.phone || '',
      designation: fresh.designation || '',
      department: fresh.department || 'hair',
      employmentType: fresh.employmentType || 'full_time',
      hireDate: fresh.hireDate ? fresh.hireDate.split('T')[0] : '',
      confirmationDate: fresh.confirmationDate ? fresh.confirmationDate.split('T')[0] : '',
      probationEndDate: fresh.probationEndDate ? fresh.probationEndDate.split('T')[0] : '',
      terminationDate: fresh.terminationDate ? fresh.terminationDate.split('T')[0] : '',
      terminationReason: fresh.terminationReason || '',
      reportsTo: fresh.reportsTo || '',
      defaultShiftStart: fresh.defaultShiftStart || '09:00',
      defaultShiftEnd: fresh.defaultShiftEnd || '18:00',
      weeklyOffDays: fresh.weeklyOffDays || [],
      specializations: fresh.specializations?.join(', ') || '',
      skillLevel: fresh.skillLevel || 'intermediate',
      certifications: fresh.certifications?.join(', ') || '',
      payType: fresh.payType || 'monthly',
      baseSalary: fresh.baseSalary?.toString() || '',
      hourlyRate: fresh.hourlyRate?.toString() || '',
      dailyRate: fresh.dailyRate?.toString() || '',
      commissionEnabled: fresh.commissionEnabled ?? true,
      commissionPercentage: fresh.commissionPercentage?.toString() || '',
      productCommissionPercentage: (fresh as any).productCommissionPercentage?.toString() || '',
      commissionType: fresh.commissionType || 'percentage_of_service',
      commissionTarget: fresh.commissionTarget?.toString() || '',
      commissionMode: !fresh.commissionEnabled ? 'off' : (fresh.commissionTarget ? 'target' : 'flat'),
      commissionRateAboveTarget: fresh.commissionRateAboveTarget?.toString() || '',
      commissionRateBelowTarget: fresh.commissionRateBelowTarget?.toString() || '',
      revenueSharePercentage: fresh.revenueSharePercentage?.toString() || '',
      tipEligible: fresh.tipEligible ?? true,
      tipPoolParticipant: fresh.tipPoolParticipant ?? false,
      bankName: fresh.bankName || '',
      bankAccountNumber: fresh.bankAccountNumber || '',
      bankIfscCode: fresh.bankIfscCode || '',
      bankAccountHolderName: fresh.bankAccountHolderName || '',
      resumeUrl: fresh.resumeUrl || '',
      idProofUrl: fresh.idProofUrl || '',
      addressProofUrl: fresh.addressProofUrl || '',
      photoUrl: fresh.photoUrl || fresh.profileImage || '',
      status: fresh.status || 'active',
      cashAdvanceLimit: fresh.cashAdvanceLimit?.toString() || '',
      primaryStoreId: fresh.storeId || fresh.stores?.[0]?.storeId || '',
      canOpenStore: fresh.canOpenStore ?? false,
      canCloseStore: fresh.canCloseStore ?? false,
    });
    setActiveTab('basic');
    setIsAddMode(true);
  };

  // Open employee profile when navigated from another page
  useEffect(() => {
    if (initialSelectedEmployee && staff.length > 0 && !hasProcessedInitialSelection.current) {
      hasProcessedInitialSelection.current = true;
      // Find the employee in the current staff list to get full data
      const fullEmployee = staff.find(s => s.id === initialSelectedEmployee.id) || initialSelectedEmployee;
      // Open the edit modal for this employee
      handleOpenEdit(fullEmployee);
      // Clear the initial selection so it doesn't reopen on next render
      onClearInitialSelection?.();
    }
  }, [initialSelectedEmployee, staff]);

  // Reset the flag when initialSelectedEmployee changes
  useEffect(() => {
    if (!initialSelectedEmployee) {
      hasProcessedInitialSelection.current = false;
    }
  }, [initialSelectedEmployee]);

  // Real-time email validation with debounce
  const validateEmail = (email: string) => {
    if (emailValidationTimeout.current) {
      clearTimeout(emailValidationTimeout.current);
    }

    if (!email || email.trim() === '') {
      setEmailError(null);
      setIsValidatingEmail(false);
      return;
    }

    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setEmailError('Please enter a valid email address');
      setIsValidatingEmail(false);
      return;
    }

    // Skip validation if editing and email hasn't changed
    if (editingEmployee && editingEmployee.email === email) {
      setEmailError(null);
      setIsValidatingEmail(false);
      return;
    }

    setIsValidatingEmail(true);
    emailValidationTimeout.current = setTimeout(async () => {
      try {
        const response = await fetch(`/api/users/check-exists?email=${encodeURIComponent(email)}&businessId=${currentUser?.businessId || ''}`);
        const data = await response.json();
        if (data.emailExists) {
          setEmailError(data.hasStaffRecord ? 'This email is already registered as staff' : 'This email is already in use');
        } else {
          setEmailError(null);
        }
      } catch (error) {
        console.error('Error validating email:', error);
      } finally {
        setIsValidatingEmail(false);
      }
    }, 500);
  };

  // Real-time phone validation with debounce
  const validatePhone = (phone: string) => {
    if (phoneValidationTimeout.current) {
      clearTimeout(phoneValidationTimeout.current);
    }

    if (!phone || phone.trim() === '') {
      setPhoneError(null);
      setIsValidatingPhone(false);
      return;
    }

    // Skip validation if editing and phone hasn't changed
    if (editingEmployee && editingEmployee.phone === phone) {
      setPhoneError(null);
      setIsValidatingPhone(false);
      return;
    }

    setIsValidatingPhone(true);
    phoneValidationTimeout.current = setTimeout(async () => {
      try {
        const response = await fetch(`/api/users/check-exists?phone=${encodeURIComponent(phone)}&businessId=${currentUser?.businessId || ''}`);
        const data = await response.json();
        if (data.phoneExists) {
          setPhoneError(data.hasStaffRecord ? 'This phone number is already registered as staff' : 'This phone number is already in use');
        } else {
          setPhoneError(null);
        }
      } catch (error) {
        console.error('Error validating phone:', error);
      } finally {
        setIsValidatingPhone(false);
      }
    }, 500);
  };

  // Clear validation errors when form is closed or reset
  useEffect(() => {
    if (!isAddMode) {
      setEmailError(null);
      setPhoneError(null);
    }
  }, [isAddMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Prevent submission if there are validation errors
    if (emailError || phoneError) {
      toast.error('Validation Error', 'Please fix the errors before submitting');
      return;
    }

    // Prevent submission while validation is in progress
    if (isValidatingEmail || isValidatingPhone) {
      toast.info('Please Wait', 'Validating form fields...');
      return;
    }

    // For editing existing employee, use the normal flow
    if (editingEmployee) {
      if (!formData.firstName || !formData.lastName) return;

      const employeeData: Employee = {
        id: editingEmployee.id,
        name: formData.displayName || `${formData.firstName} ${formData.lastName}`,
        role: formData.designation || 'Staff',
        roles: [formData.designation || 'Staff'],
        avatar: formData.photoUrl || undefined,
        storeId: formData.primaryStoreId || undefined,
        cashAdvanceLimit: formData.cashAdvanceLimit ? parseFloat(formData.cashAdvanceLimit) : undefined,
        employeeCode: formData.employeeCode || undefined,
        firstName: formData.firstName,
        lastName: formData.lastName,
        displayName: formData.displayName || `${formData.firstName} ${formData.lastName}`,
        email: formData.email || undefined,
        phone: formData.phone || undefined,
        designation: formData.designation || undefined,
        department: formData.department,
        employmentType: formData.employmentType,
        hireDate: formData.hireDate || undefined,
        confirmationDate: formData.confirmationDate || undefined,
        probationEndDate: formData.probationEndDate || undefined,
        terminationDate: formData.terminationDate || undefined,
        terminationReason: formData.terminationReason || undefined,
        reportsTo: formData.reportsTo || undefined,
        defaultShiftStart: formData.defaultShiftStart || undefined,
        defaultShiftEnd: formData.defaultShiftEnd || undefined,
        weeklyOffDays: formData.weeklyOffDays.length > 0 ? formData.weeklyOffDays : undefined,
        specializations: formData.specializations ? formData.specializations.split(',').map(s => s.trim()) : undefined,
        skillLevel: formData.skillLevel,
        certifications: formData.certifications ? formData.certifications.split(',').map(s => s.trim()) : undefined,
        payType: formData.payType,
        baseSalary: formData.baseSalary ? parseFloat(formData.baseSalary) : undefined,
        hourlyRate: formData.hourlyRate ? parseFloat(formData.hourlyRate) : undefined,
        dailyRate: formData.dailyRate ? parseFloat(formData.dailyRate) : undefined,
        commissionEnabled: !!(parseFloat(formData.commissionPercentage) > 0 || parseFloat(formData.productCommissionPercentage) > 0 || (formData.commissionTarget && parseFloat(formData.commissionTarget) > 0)),
        commissionPercentage: formData.commissionPercentage !== '' ? parseFloat(formData.commissionPercentage) : 0,
        productCommissionPercentage: formData.productCommissionPercentage !== '' ? parseFloat(formData.productCommissionPercentage) : 0,
        commissionType: formData.commissionType,
        commissionTarget: formData.commissionTarget !== '' && parseFloat(formData.commissionTarget) > 0 ? parseFloat(formData.commissionTarget) : null,
        commissionRateAboveTarget: formData.commissionTarget !== '' && parseFloat(formData.commissionTarget) > 0 && formData.commissionRateAboveTarget !== '' ? parseFloat(formData.commissionRateAboveTarget) : null,
        commissionRateBelowTarget: formData.commissionTarget !== '' && parseFloat(formData.commissionTarget) > 0 && formData.commissionRateBelowTarget !== '' ? parseFloat(formData.commissionRateBelowTarget) : null,
        revenueSharePercentage: formData.revenueSharePercentage ? parseFloat(formData.revenueSharePercentage) : undefined,
        tipEligible: formData.tipEligible,
        tipPoolParticipant: formData.tipPoolParticipant,
        bankName: formData.bankName || undefined,
        bankAccountNumber: formData.bankAccountNumber || undefined,
        bankIfscCode: formData.bankIfscCode || undefined,
        bankAccountHolderName: formData.bankAccountHolderName || undefined,
        resumeUrl: formData.resumeUrl || undefined,
        idProofUrl: formData.idProofUrl || undefined,
        addressProofUrl: formData.addressProofUrl || undefined,
        photoUrl: formData.photoUrl || undefined,
        status: formData.status,
        canOpenStore: formData.canOpenStore,
        canCloseStore: formData.canCloseStore,
      };

      if (onUpdateStaff) {
        onUpdateStaff(employeeData);
      }
      // Update viewing employee with saved data so profile panel shows fresh info
      if (viewingEmployee && (viewingEmployee.id === editingEmployee?.id || viewingEmployee.staffId === editingEmployee?.staffId)) {
        setViewingEmployee({ ...viewingEmployee, ...employeeData });
      }
      setIsAddMode(false);
      setEditingEmployee(null);
      setFormData(initialFormData);
      return;
    }

    // For new employee - handle based on onboarding mode
    if (onboardingMode === 'quick') {
      // Quick Add mode - validate password
      if (!formData.firstName || !formData.lastName) return;

      const passwordValidation = validatePassword(tempPassword);
      if (!passwordValidation.valid) {
        toast.error(`Password requirements not met: ${passwordValidation.errors.join(', ')}`);
        return;
      }

      const employeeData: Employee & { password?: string } = {
        id: `staff-${Date.now()}`,
        name: formData.displayName || `${formData.firstName} ${formData.lastName}`,
        role: formData.designation || 'Staff',
        roles: [formData.designation || 'Staff'],
        avatar: formData.photoUrl || undefined,
        storeId: formData.primaryStoreId || undefined,
        cashAdvanceLimit: formData.cashAdvanceLimit ? parseFloat(formData.cashAdvanceLimit) : undefined,
        employeeCode: formData.employeeCode || undefined,
        firstName: formData.firstName,
        lastName: formData.lastName,
        displayName: formData.displayName || `${formData.firstName} ${formData.lastName}`,
        email: formData.email || undefined,
        phone: formData.phone || undefined,
        designation: formData.designation || undefined,
        department: formData.department,
        employmentType: formData.employmentType,
        hireDate: formData.hireDate || undefined,
        confirmationDate: formData.confirmationDate || undefined,
        probationEndDate: formData.probationEndDate || undefined,
        terminationDate: formData.terminationDate || undefined,
        terminationReason: formData.terminationReason || undefined,
        reportsTo: formData.reportsTo || undefined,
        defaultShiftStart: formData.defaultShiftStart || undefined,
        defaultShiftEnd: formData.defaultShiftEnd || undefined,
        weeklyOffDays: formData.weeklyOffDays.length > 0 ? formData.weeklyOffDays : undefined,
        specializations: formData.specializations ? formData.specializations.split(',').map(s => s.trim()) : undefined,
        skillLevel: formData.skillLevel,
        certifications: formData.certifications ? formData.certifications.split(',').map(s => s.trim()) : undefined,
        payType: formData.payType,
        baseSalary: formData.baseSalary ? parseFloat(formData.baseSalary) : undefined,
        hourlyRate: formData.hourlyRate ? parseFloat(formData.hourlyRate) : undefined,
        dailyRate: formData.dailyRate ? parseFloat(formData.dailyRate) : undefined,
        commissionEnabled: !!(parseFloat(formData.commissionPercentage) > 0 || parseFloat(formData.productCommissionPercentage) > 0 || (formData.commissionTarget && parseFloat(formData.commissionTarget) > 0)),
        commissionPercentage: formData.commissionPercentage !== '' ? parseFloat(formData.commissionPercentage) : 0,
        productCommissionPercentage: formData.productCommissionPercentage !== '' ? parseFloat(formData.productCommissionPercentage) : 0,
        commissionType: formData.commissionType,
        commissionTarget: formData.commissionTarget !== '' && parseFloat(formData.commissionTarget) > 0 ? parseFloat(formData.commissionTarget) : null,
        commissionRateAboveTarget: formData.commissionTarget !== '' && parseFloat(formData.commissionTarget) > 0 && formData.commissionRateAboveTarget !== '' ? parseFloat(formData.commissionRateAboveTarget) : null,
        commissionRateBelowTarget: formData.commissionTarget !== '' && parseFloat(formData.commissionTarget) > 0 && formData.commissionRateBelowTarget !== '' ? parseFloat(formData.commissionRateBelowTarget) : null,
        revenueSharePercentage: formData.revenueSharePercentage ? parseFloat(formData.revenueSharePercentage) : undefined,
        tipEligible: formData.tipEligible,
        tipPoolParticipant: formData.tipPoolParticipant,
        bankName: formData.bankName || undefined,
        bankAccountNumber: formData.bankAccountNumber || undefined,
        bankIfscCode: formData.bankIfscCode || undefined,
        bankAccountHolderName: formData.bankAccountHolderName || undefined,
        resumeUrl: formData.resumeUrl || undefined,
        idProofUrl: formData.idProofUrl || undefined,
        addressProofUrl: formData.addressProofUrl || undefined,
        photoUrl: formData.photoUrl || undefined,
        status: formData.status,
        canOpenStore: formData.canOpenStore,
        canCloseStore: formData.canCloseStore,
        password: tempPassword,
      };

      onAddStaff(employeeData as Employee);
      setIsAddMode(false);
      setFormData(initialFormData);
      setTempPassword('');
    } else {
      // Send Invite mode
      if (!formData.email) {
        toast.error('Email is required for sending invitation');
        return;
      }
      if (!currentUser?.businessId) {
        toast.error('Business context not available');
        return;
      }

      setInviteLoading(true);
      try {
        const response = await fetch('/api/staff/invite', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: formData.email,
            businessId: currentUser.businessId,
            storeId: formData.primaryStoreId || undefined,
            designation: formData.designation || undefined,
            department: formData.department,
            employmentType: formData.employmentType,
            invitedBy: currentUser.id,
            invitedByName: currentUser.name
          })
        });

        if (response.ok) {
          const data = await response.json();
          await fetchInvitations();

          // Copy invite URL to clipboard
          if (data.data?.inviteUrl) {
            try {
              await navigator.clipboard.writeText(data.data.inviteUrl);
              toast.success('Invitation sent! Invite link copied to clipboard.');
            } catch {
              toast.success(`Invitation sent! Invite link: ${data.data.inviteUrl}`);
            }
          } else {
            toast.success('Invitation sent successfully!');
          }

          setIsAddMode(false);
          setFormData(initialFormData);
        } else {
          const error = await response.json();
          toast.error(error.error || 'Failed to send invitation');
        }
      } catch (error) {
        console.error('Failed to send invitation:', error);
        toast.error('Failed to send invitation');
      } finally {
        setInviteLoading(false);
      }
    }
  };

  // Handle deactivation/termination of employee
  const handleDeactivateEmployee = async () => {
    if (!editingEmployee) return;

    setIsDeactivating(true);
    try {
      const updateData: any = {
        id: editingEmployee.id,
        status: deactivateAction,
        businessId: currentUser?.businessId,
      };

      if (deactivateAction === 'terminated') {
        updateData.terminationDate = new Date().toISOString().split('T')[0];
        updateData.terminationReason = deactivateReason || 'Resigned/Left';
      }

      const response = await fetch(`/api/staff/${editingEmployee.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      });

      if (response.ok) {
        const data = await response.json();
        onUpdateStaff(data.data);
        toast.success('Success', deactivateAction === 'terminated' 
          ? 'Employee has been marked as terminated' 
          : 'Employee has been deactivated');
        setShowDeactivateModal(false);
        setDeactivateReason('');
        setIsAddMode(false);
        setEditingEmployee(null);
      } else {
        const error = await response.json();
        toast.error('Error', error.error || 'Failed to update employee status');
      }
    } catch (error) {
      console.error('Failed to deactivate employee:', error);
      toast.error('Error', 'Failed to update employee status');
    } finally {
      setIsDeactivating(false);
    }
  };

  const filteredStaff = staff.filter(s => {
    const matchesSearch = (s.displayName || s.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.employeeCode || s.id || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.phone || '').includes(searchTerm);

    const matchesStoreFilter = !filterByStore ||
      (s as any).stores?.some((store: any) => store.storeId === filterByStore) ||
      (s as any).storeId === filterByStore;

    const matchesManagerFilter = !filterByManager || (s as any).isManager;

    return matchesSearch && matchesStoreFilter && matchesManagerFilter;
  });

  // Group staff by store for grid view
  const staffByStore = useMemo(() => {
    const groups: { storeId: string; storeName: string; staff: Employee[] }[] = [];
    const storeMap = new Map<string, Employee[]>();

    filteredStaff.forEach(emp => {
      const sId = (emp as any).stores?.[0]?.storeId || emp.storeId || 'unassigned';
      if (!storeMap.has(sId)) storeMap.set(sId, []);
      storeMap.get(sId)!.push(emp);
    });

    storeMap.forEach((staffList, sId) => {
      // Sort managers first
      staffList.sort((a, b) => {
        const aM = (a as any).isManager ? 1 : 0;
        const bM = (b as any).isManager ? 1 : 0;
        return bM - aM;
      });
      groups.push({
        storeId: sId,
        storeName: sId === 'unassigned' ? 'Unassigned' : (stores.find(s => s.id === sId || s.storeId === sId)?.name || 'Unknown Store'),
        staff: staffList,
      });
    });

    // Sort groups: named stores first alphabetically, then unassigned
    groups.sort((a, b) => {
      if (a.storeId === 'unassigned') return 1;
      if (b.storeId === 'unassigned') return -1;
      return a.storeName.localeCompare(b.storeName);
    });

    return groups;
  }, [filteredStaff, stores]);

  // Staff list for the selected store in Miller view
  const millerStoreStaff = useMemo(() => {
    if (!millerSelectedStoreId) return [];
    const group = staffByStore.find(g => g.storeId === millerSelectedStoreId);
    return group?.staff || [];
  }, [millerSelectedStoreId, staffByStore]);

  // Reset Miller selections when filters change
  useEffect(() => {
    setMillerSelectedStoreId(null);
    setMillerSelectedEmployee(null);
    setMillerMobileColumn('stores');
  }, [searchTerm, filterByStore, filterByManager]);

  const tabs: { id: FormTab; label: string; icon: React.ReactNode }[] = [
    { id: 'basic', label: 'Basic Info', icon: <User className="w-4 h-4" /> },
    { id: 'employment', label: 'Employment', icon: <Briefcase className="w-4 h-4" /> },
    { id: 'schedule', label: 'Schedule & Skills', icon: <Clock className="w-4 h-4" /> },
    { id: 'compensation', label: 'Compensation', icon: <IndianRupee className="w-4 h-4" /> },
    { id: 'banking', label: 'Banking', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'documents', label: 'Documents', icon: <FileText className="w-4 h-4" /> },
  ];

  const renderFormContent = () => {
    switch (activeTab) {
      case 'basic':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">First Name *</label>
                <input
                  type="text"
                  required
                  value={formData.firstName}
                  onChange={e => setFormData({...formData, firstName: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                  placeholder="Rajesh"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Last Name *</label>
                <input
                  type="text"
                  required
                  value={formData.lastName}
                  onChange={e => setFormData({...formData, lastName: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                  placeholder="Kumar"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Display Name</label>
                <input
                  type="text"
                  value={formData.displayName}
                  onChange={e => setFormData({...formData, displayName: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                  placeholder="Rajesh Kumar"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Employee Code</label>
                <input
                  type="text"
                  disabled={!!editingEmployee}
                  value={formData.employeeCode}
                  onChange={e => setFormData({...formData, employeeCode: e.target.value})}
                  className={`w-full border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none ${editingEmployee ? 'bg-slate-800/50 text-slate-500 cursor-not-allowed' : 'bg-slate-800'}`}
                  placeholder="SM-STF-001"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Designation</label>
                <input
                  type="text"
                  value={formData.designation}
                  onChange={e => setFormData({...formData, designation: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                  placeholder="Senior Stylist"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Email</label>
                <div className="relative">
                  <input
                    type="email"
                    value={formData.email}
                    onChange={e => {
                      setFormData({...formData, email: e.target.value});
                      validateEmail(e.target.value);
                    }}
                    className={`w-full bg-slate-800 border rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none ${emailError ? 'border-red-500' : 'border-slate-700'}`}
                    placeholder="rajesh@salonmate.in"
                  />
                  {isValidatingEmail && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <div className="w-4 h-4 border-2 border-slate-500 border-t-indigo-500 rounded-full animate-spin" />
                    </div>
                  )}
                </div>
                {emailError && (
                  <p className="text-red-400 text-xs mt-1 ml-1">{emailError}</p>
                )}
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Phone</label>
                <div className="relative">
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={e => {
                      setFormData({...formData, phone: e.target.value});
                      validatePhone(e.target.value);
                    }}
                    className={`w-full bg-slate-800 border rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none ${phoneError ? 'border-red-500' : 'border-slate-700'}`}
                    placeholder="+91 98765 43210"
                  />
                  {isValidatingPhone && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      <div className="w-4 h-4 border-2 border-slate-500 border-t-indigo-500 rounded-full animate-spin" />
                    </div>
                  )}
                </div>
                {phoneError && (
                  <p className="text-red-400 text-xs mt-1 ml-1">{phoneError}</p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Department</label>
                <select
                  value={formData.department}
                  onChange={e => setFormData({...formData, department: e.target.value as Department})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                >
                  {DEPARTMENTS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Primary Store</label>
                {editingEmployee ? (
                  <div className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 px-4 text-slate-400">
                    {stores.find(s => s.id === formData.primaryStoreId || s.storeId === formData.primaryStoreId)?.name || 'No store assigned'}
                  </div>
                ) : (
                  <select
                    value={formData.primaryStoreId}
                    onChange={e => {
                      const newStoreId = e.target.value;
                      const selectedStore = stores.find(s => s.id === newStoreId || s.storeId === newStoreId);
                      const isEmployeeTheManager = editingEmployee && selectedStore?.managerId === editingEmployee.userId;

                      setFormData({
                        ...formData,
                        primaryStoreId: newStoreId,
                        // Auto-set reportsTo to store manager (unless employee is the manager)
                        reportsTo: isEmployeeTheManager ? '' : (selectedStore?.managerId || formData.reportsTo)
                      });
                    }}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                  >
                    <option value="">-- Select Store --</option>
                    {stores.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                )}
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Profile Photo</label>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              {formData.photoUrl ? (
                <div className="flex items-center gap-3 p-3 bg-slate-800 border border-slate-700 rounded-xl">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-700 flex-shrink-0">
                    <img src={formData.photoUrl} alt="Profile" className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white truncate">{formData.photoUrl.split('/').pop()}</p>
                    <p className="text-xs text-slate-500">Photo uploaded</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile('photoUrl')}
                    className="p-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="w-full p-4 border-2 border-dashed border-slate-700 rounded-xl hover:border-indigo-500/50 hover:bg-slate-800/50 transition-all flex flex-col items-center gap-2 text-slate-400 hover:text-indigo-400 disabled:opacity-50"
                >
                  {uploadingPhoto ? (
                    <>
                      <Loader2 className="w-8 h-8 animate-spin" />
                      <span className="text-sm">Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Image className="w-8 h-8" />
                      <span className="text-sm font-medium">Click to upload photo</span>
                      <span className="text-xs text-slate-500">JPEG, PNG, GIF, WebP (max 5MB)</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Quick Add Mode - Password Section */}
            {!editingEmployee && onboardingMode === 'quick' && (
              <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700 mt-4">
                <h4 className="text-sm font-bold text-slate-300 mb-3 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-indigo-400" />
                  Login Credentials
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">
                      Temporary Password *
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={tempPassword}
                        onChange={(e) => setTempPassword(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 pr-12 text-white focus:border-indigo-500 outline-none"
                        placeholder="Min 8 chars, 1 upper, 1 lower, 1 number"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                    {tempPassword && (
                      <div className="mt-2 text-xs">
                        {validatePassword(tempPassword).valid ? (
                          <span className="text-green-400">Password meets requirements</span>
                        ) : (
                          <span className="text-amber-400">
                            Missing: {validatePassword(tempPassword).errors.join(', ')}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col justify-end">
                    <button
                      type="button"
                      onClick={generatePassword}
                      className="px-4 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Generate Strong Password
                    </button>
                  </div>
                </div>
                <p className="text-xs text-amber-400 mt-3 flex items-start gap-1">
                  <span className="text-amber-500">⚠️</span>
                  Share this password securely with the employee. They can change it after first login.
                </p>
              </div>
            )}

            {/* Send Invite Mode - Info Section */}
            {!editingEmployee && onboardingMode === 'invite' && (
              <div className="p-4 bg-blue-900/20 rounded-xl border border-blue-700/50 mt-4">
                <h4 className="text-sm font-bold text-blue-400 mb-2 flex items-center gap-2">
                  <Send className="w-4 h-4" />
                  Email Invitation
                </h4>
                <p className="text-sm text-slate-400">
                  An invitation link will be generated for the employee to set up their own account.
                  The invitation expires in 7 days. Make sure to enter a valid email address above.
                </p>
                <p className="text-xs text-blue-400 mt-2">
                  The employee will receive a link to create their password and complete their profile.
                </p>
              </div>
            )}
          </div>
        );
      case 'employment':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Employment Type</label>
                <select
                  value={formData.employmentType}
                  onChange={e => setFormData({...formData, employmentType: e.target.value as EmploymentType})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                >
                  {EMPLOYMENT_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Status</label>
                <select
                  value={formData.status}
                  onChange={e => setFormData({...formData, status: e.target.value as StaffStatus})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                >
                  {STAFF_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Hire Date</label>
                <input
                  type="date"
                  value={formData.hireDate}
                  onChange={e => setFormData({...formData, hireDate: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Confirmation Date</label>
                <input
                  type="date"
                  value={formData.confirmationDate}
                  onChange={e => setFormData({...formData, confirmationDate: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Probation End Date</label>
                <input
                  type="date"
                  value={formData.probationEndDate}
                  onChange={e => setFormData({...formData, probationEndDate: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Reports To</label>
              {(() => {
                const selectedStore = stores.find(s => s.id === formData.primaryStoreId || s.storeId === formData.primaryStoreId);
                const isEmployeeTheManager = editingEmployee && selectedStore?.managerId === editingEmployee.userId;
                const storeManagerName = selectedStore?.managerName;

                if (isEmployeeTheManager) {
                  return (
                    <div className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 px-4 text-slate-400">
                      Self (Store Manager)
                    </div>
                  );
                }

                if (storeManagerName) {
                  return (
                    <div className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white">
                      {storeManagerName} <span className="text-slate-500">(Store Manager)</span>
                    </div>
                  );
                }

                return (
                  <div className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-3 px-4 text-slate-500">
                    Select a store first
                  </div>
                );
              })()}
              {formData.primaryStoreId && (() => {
                const selectedStore = stores.find(s => s.id === formData.primaryStoreId || s.storeId === formData.primaryStoreId);
                const isEmployeeTheManager = editingEmployee && selectedStore?.managerId === editingEmployee.userId;
                if (isEmployeeTheManager) {
                  return <p className="text-xs text-indigo-400 mt-1">This employee is the manager of the selected store</p>;
                }
                return null;
              })()}
            </div>
            {formData.status === 'terminated' && (
              <div className="bg-red-900/20 border border-red-800 rounded-xl p-4 space-y-4">
                <div>
                  <label className="text-xs font-bold text-red-400 uppercase tracking-wider ml-1 mb-1 block">Termination Date</label>
                  <input
                    type="date"
                    value={formData.terminationDate}
                    onChange={e => setFormData({...formData, terminationDate: e.target.value})}
                    className="w-full bg-slate-800 border border-red-700 rounded-xl py-3 px-4 text-white focus:border-red-500 outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-red-400 uppercase tracking-wider ml-1 mb-1 block">Termination Reason</label>
                  <textarea
                    value={formData.terminationReason}
                    onChange={e => setFormData({...formData, terminationReason: e.target.value})}
                    className="w-full bg-slate-800 border border-red-700 rounded-xl py-3 px-4 text-white focus:border-red-500 outline-none"
                    rows={2}
                    placeholder="Reason for termination..."
                  />
                </div>
              </div>
            )}

            {/* Store Operations Permissions */}
            <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 space-y-4">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-indigo-400" /> Store Operations Permissions
              </h4>
              <p className="text-xs text-slate-400">
                Allow this staff member to open or close the store. Typically enabled for managers and trusted senior staff.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between bg-slate-900/50 border border-slate-700 rounded-xl p-4">
                  <div>
                    <label className="text-sm font-bold text-white">Can Open Store</label>
                    <p className="text-xs text-slate-500 mt-0.5">Allow staff to open store for the day</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormData({...formData, canOpenStore: !formData.canOpenStore})}
                    className={`w-12 h-6 rounded-full transition-all ${formData.canOpenStore ? 'bg-green-600' : 'bg-slate-700'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full transition-transform ${formData.canOpenStore ? 'translate-x-6' : 'translate-x-0.5'}`} />
                  </button>
                </div>
                <div className="flex items-center justify-between bg-slate-900/50 border border-slate-700 rounded-xl p-4">
                  <div>
                    <label className="text-sm font-bold text-white">Can Close Store</label>
                    <p className="text-xs text-slate-500 mt-0.5">Allow staff to close store for the day</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormData({...formData, canCloseStore: !formData.canCloseStore})}
                    className={`w-12 h-6 rounded-full transition-all ${formData.canCloseStore ? 'bg-green-600' : 'bg-slate-700'}`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full transition-transform ${formData.canCloseStore ? 'translate-x-6' : 'translate-x-0.5'}`} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      case 'schedule':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Default Shift Start</label>
                <input
                  type="time"
                  value={formData.defaultShiftStart}
                  onChange={e => setFormData({...formData, defaultShiftStart: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Default Shift End</label>
                <input
                  type="time"
                  value={formData.defaultShiftEnd}
                  onChange={e => setFormData({...formData, defaultShiftEnd: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-2 block">Weekly Off Days</label>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map(day => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      const newDays = formData.weeklyOffDays.includes(day)
                        ? formData.weeklyOffDays.filter(d => d !== day)
                        : [...formData.weeklyOffDays, day];
                      setFormData({...formData, weeklyOffDays: newDays});
                    }}
                    className={`px-3 py-2 rounded-lg text-sm font-bold border transition-all ${formData.weeklyOffDays.includes(day) ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'}`}
                  >
                    {day.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Skill Level</label>
              <select
                value={formData.skillLevel}
                onChange={e => setFormData({...formData, skillLevel: e.target.value as SkillLevel})}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
              >
                {SKILL_LEVELS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Specializations (comma separated)</label>
              <input
                type="text"
                value={formData.specializations}
                onChange={e => setFormData({...formData, specializations: e.target.value})}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                placeholder="Hair Coloring, Bridal Makeup, Keratin Treatment"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Certifications (comma separated)</label>
              <input
                type="text"
                value={formData.certifications}
                onChange={e => setFormData({...formData, certifications: e.target.value})}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                placeholder="L'Oreal Color Expert, Wella Professional"
              />
            </div>
          </div>
        );
      case 'compensation':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Pay Type</label>
                <select
                  value={formData.payType}
                  onChange={e => setFormData({...formData, payType: e.target.value as PayType})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                >
                  {PAY_TYPES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </div>
              {formData.payType === 'monthly' && (
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Base Salary (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.baseSalary}
                    onChange={e => setFormData({...formData, baseSalary: e.target.value})}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                    placeholder="25000"
                  />
                </div>
              )}
              {formData.payType === 'hourly' && (
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Hourly Rate (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.hourlyRate}
                    onChange={e => setFormData({...formData, hourlyRate: e.target.value})}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                    placeholder="150"
                  />
                </div>
              )}
              {formData.payType === 'daily' && (
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Daily Rate (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.dailyRate}
                    onChange={e => setFormData({...formData, dailyRate: e.target.value})}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                    placeholder="1000"
                  />
                </div>
              )}
            </div>
            {formData.payType === 'commission_only' ? (
              <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 space-y-4">
                <h3 className="text-sm font-bold text-white">Revenue Sharing</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Staff Share (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={formData.revenueSharePercentage}
                      onChange={e => setFormData({...formData, revenueSharePercentage: e.target.value})}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                      placeholder="40"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Owner Share (%)</label>
                    <input
                      type="number"
                      disabled
                      value={formData.revenueSharePercentage ? (100 - parseFloat(formData.revenueSharePercentage)).toString() : ''}
                      className="w-full bg-slate-900/50 border border-slate-700 rounded-xl py-3 px-4 text-slate-400 outline-none cursor-not-allowed"
                      placeholder="60"
                    />
                  </div>
                </div>
                {formData.revenueSharePercentage && (
                  <p className="text-xs text-emerald-400">
                    Staff {formData.revenueSharePercentage}% / Owner {100 - parseFloat(formData.revenueSharePercentage)}%
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 space-y-4">
                  <label className="text-sm font-bold text-white block">Commission</label>

                  {/* 1. Service Sales Commission */}
                  {(() => {
                    const hasServiceComm = !!(formData.commissionPercentage && parseFloat(formData.commissionPercentage) > 0);
                    const hasTarget = !!(formData.commissionTarget && parseFloat(formData.commissionTarget) > 0);
                    return (
                      <div className={`rounded-xl border p-3 space-y-2 transition-all ${hasServiceComm ? 'bg-indigo-500/5 border-indigo-500/30' : 'bg-slate-900/50 border-slate-700/50'}`}>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-indigo-400"></span>
                            <span className="text-sm text-white font-medium">Service Sales Commission</span>
                          </div>
                          <button type="button"
                            onClick={() => {
                              if (hasServiceComm) {
                                setFormData({...formData, commissionPercentage: '', commissionMode: hasTarget ? 'target' : 'off', commissionEnabled: hasTarget});
                              } else {
                                if (hasTarget) {
                                  toast.info('Switching to Flat', 'Target-based commission has been cleared');
                                  setFormData({...formData, commissionPercentage: '10', commissionTarget: '', commissionRateAboveTarget: '', commissionRateBelowTarget: '', commissionMode: 'flat', commissionEnabled: true});
                                } else {
                                  setFormData({...formData, commissionPercentage: '10', commissionMode: 'flat', commissionEnabled: true});
                                }
                              }
                            }}
                            className={`w-10 h-5 rounded-full transition-all ${hasServiceComm ? 'bg-indigo-600' : 'bg-slate-700'}`}>
                            <div className={`w-4 h-4 bg-white rounded-full transition-transform ${hasServiceComm ? 'translate-x-5' : 'translate-x-0.5'}`} />
                          </button>
                        </div>
                        {hasServiceComm && (
                          <div className="flex items-center gap-2 pl-4">
                            <input type="number" min="0" max="100" value={formData.commissionPercentage}
                              onChange={e => setFormData({...formData, commissionPercentage: e.target.value})}
                              className="w-16 bg-slate-800 border border-slate-700 rounded-lg py-1.5 px-2 text-white text-center text-sm focus:border-indigo-500 outline-none"
                              placeholder="10" />
                            <span className="text-xs text-slate-400">% of service revenue</span>
                          </div>
                        )}
                        {hasTarget && !hasServiceComm && (
                          <p className="text-[10px] text-slate-500 pl-4 italic">Disabled — Target-Based is active</p>
                        )}
                      </div>
                    );
                  })()}

                  {/* 2. Product Sales Commission */}
                  {(() => {
                    const hasProductComm = !!(formData.productCommissionPercentage && parseFloat(formData.productCommissionPercentage) > 0);
                    return (
                      <div className={`rounded-xl border p-3 space-y-2 transition-all ${hasProductComm ? 'bg-emerald-500/5 border-emerald-500/30' : 'bg-slate-900/50 border-slate-700/50'}`}>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                            <span className="text-sm text-white font-medium">Product Sales Commission</span>
                          </div>
                          <button type="button"
                            onClick={() => {
                              if (hasProductComm) {
                                setFormData({...formData, productCommissionPercentage: ''});
                              } else {
                                setFormData({...formData, productCommissionPercentage: '5', commissionEnabled: true});
                              }
                            }}
                            className={`w-10 h-5 rounded-full transition-all ${hasProductComm ? 'bg-emerald-600' : 'bg-slate-700'}`}>
                            <div className={`w-4 h-4 bg-white rounded-full transition-transform ${hasProductComm ? 'translate-x-5' : 'translate-x-0.5'}`} />
                          </button>
                        </div>
                        {hasProductComm && (
                          <div className="flex items-center gap-2 pl-4">
                            <input type="number" min="0" max="100" value={formData.productCommissionPercentage}
                              onChange={e => setFormData({...formData, productCommissionPercentage: e.target.value})}
                              className="w-16 bg-slate-800 border border-slate-700 rounded-lg py-1.5 px-2 text-white text-center text-sm focus:border-emerald-500 outline-none"
                              placeholder="5" />
                            <span className="text-xs text-slate-400">% of product revenue</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* 3. Target-Based Commission */}
                  {(() => {
                    const hasTarget = !!(formData.commissionTarget && parseFloat(formData.commissionTarget) > 0);
                    const hasServiceComm = !!(formData.commissionPercentage && parseFloat(formData.commissionPercentage) > 0);
                    return (
                      <div className={`rounded-xl border p-3 space-y-3 transition-all ${hasTarget ? 'bg-amber-500/5 border-amber-500/30' : 'bg-slate-900/50 border-slate-700/50'}`}>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                            <span className="text-sm text-white font-medium">Target-Based Commission</span>
                          </div>
                          <button type="button"
                            onClick={() => {
                              if (hasTarget) {
                                setFormData({...formData, commissionTarget: '', commissionRateAboveTarget: '', commissionRateBelowTarget: '', commissionMode: hasServiceComm ? 'flat' : 'off', commissionEnabled: hasServiceComm});
                              } else {
                                if (hasServiceComm) {
                                  toast.info('Switching to Target', 'Service sales commission has been cleared');
                                  setFormData({...formData, commissionPercentage: '', commissionTarget: formData.baseSalary ? (parseFloat(formData.baseSalary) * 4).toString() : '', commissionRateAboveTarget: '10', commissionRateBelowTarget: '5', commissionMode: 'target', commissionEnabled: true});
                                } else {
                                  setFormData({...formData, commissionTarget: formData.baseSalary ? (parseFloat(formData.baseSalary) * 4).toString() : '', commissionRateAboveTarget: '10', commissionRateBelowTarget: '5', commissionMode: 'target', commissionEnabled: true});
                                }
                              }
                            }}
                            className={`w-10 h-5 rounded-full transition-all ${hasTarget ? 'bg-amber-600' : 'bg-slate-700'}`}>
                            <div className={`w-4 h-4 bg-white rounded-full transition-transform ${hasTarget ? 'translate-x-5' : 'translate-x-0.5'}`} />
                          </button>
                        </div>
                        {hasServiceComm && !hasTarget && (
                          <p className="text-[10px] text-slate-500 pl-4 italic">Enabling this will clear Service Sales Commission</p>
                        )}
                        {hasTarget && (
                          <>
                            <div className="pl-4">
                              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Monthly Target (₹)</label>
                              <input type="number" min="0" value={formData.commissionTarget}
                                onChange={e => setFormData({...formData, commissionTarget: e.target.value})}
                                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-white text-sm focus:border-amber-500 outline-none"
                                placeholder="60000" />
                              {formData.baseSalary && parseFloat(formData.baseSalary) > 0 && (
                                <button type="button"
                                  onClick={() => setFormData({...formData, commissionTarget: (parseFloat(formData.baseSalary) * 4).toString()})}
                                  className="text-xs text-amber-400 hover:text-amber-300 mt-1">
                                  Suggest: Salary × 4 = ₹{(parseFloat(formData.baseSalary) * 4).toLocaleString('en-IN')}
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-3 pl-4">
                              <div>
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Above Target (%)</label>
                                <input type="number" min="0" max="100" value={formData.commissionRateAboveTarget}
                                  onChange={e => setFormData({...formData, commissionRateAboveTarget: e.target.value})}
                                  className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-white text-sm focus:border-amber-500 outline-none"
                                  placeholder="10" />
                              </div>
                              <div>
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">Below Target (%)</label>
                                <input type="number" min="0" max="100" value={formData.commissionRateBelowTarget}
                                  onChange={e => setFormData({...formData, commissionRateBelowTarget: e.target.value})}
                                  className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-white text-sm focus:border-amber-500 outline-none"
                                  placeholder="5" />
                              </div>
                            </div>
                            {formData.commissionTarget && (
                              <p className="text-xs text-amber-400 pl-4">
                                Target ₹{parseFloat(formData.commissionTarget).toLocaleString('en-IN')} | Above: {formData.commissionRateAboveTarget || 0}% · Below: {formData.commissionRateBelowTarget || 0}%
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })()}

                  {/* Summary */}
                  {!formData.commissionEnabled && (
                    <p className="text-xs text-slate-500 italic text-center">No commission configured</p>
                  )}
                </div>
              </>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center justify-between bg-slate-800/50 border border-slate-700 rounded-xl p-4">
                <label className="text-sm font-bold text-white">Tip Eligible</label>
                <button
                  type="button"
                  onClick={() => setFormData({...formData, tipEligible: !formData.tipEligible})}
                  className={`w-12 h-6 rounded-full transition-all ${formData.tipEligible ? 'bg-green-600' : 'bg-slate-700'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full transition-transform ${formData.tipEligible ? 'translate-x-6' : 'translate-x-0.5'}`} />
                </button>
              </div>
              <div className="flex items-center justify-between bg-slate-800/50 border border-slate-700 rounded-xl p-4">
                <label className="text-sm font-bold text-white">Tip Pool Participant</label>
                <button
                  type="button"
                  onClick={() => setFormData({...formData, tipPoolParticipant: !formData.tipPoolParticipant})}
                  className={`w-12 h-6 rounded-full transition-all ${formData.tipPoolParticipant ? 'bg-green-600' : 'bg-slate-700'}`}
                >
                  <div className={`w-5 h-5 bg-white rounded-full transition-transform ${formData.tipPoolParticipant ? 'translate-x-6' : 'translate-x-0.5'}`} />
                </button>
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-indigo-400 uppercase tracking-wider ml-1 mb-1 block flex items-center gap-1">
                <HandCoins className="w-3 h-3" /> Cash Advance Limit (INR)
              </label>
              <input
                type="number"
                min="0"
                value={formData.cashAdvanceLimit}
                onChange={e => setFormData({...formData, cashAdvanceLimit: e.target.value})}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                placeholder="5000"
              />
            </div>
          </div>
        );
      case 'banking':
        return (
          <div className="space-y-4">
            <div className="bg-amber-900/20 border border-amber-800 rounded-xl p-4 mb-4">
              <p className="text-amber-400 text-sm">Banking details are used for salary disbursement. Please ensure accuracy.</p>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Bank Name</label>
              <input
                type="text"
                value={formData.bankName}
                onChange={e => setFormData({...formData, bankName: e.target.value})}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                placeholder="State Bank of India"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Account Holder Name</label>
              <input
                type="text"
                value={formData.bankAccountHolderName}
                onChange={e => setFormData({...formData, bankAccountHolderName: e.target.value})}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                placeholder="Rajesh Kumar"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">Account Number</label>
                <input
                  type="text"
                  value={formData.bankAccountNumber}
                  onChange={e => setFormData({...formData, bankAccountNumber: e.target.value})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                  placeholder="1234567890123"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">IFSC Code</label>
                <input
                  type="text"
                  value={formData.bankIfscCode}
                  onChange={e => setFormData({...formData, bankIfscCode: e.target.value.toUpperCase()})}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                  placeholder="SBIN0001234"
                />
              </div>
            </div>
          </div>
        );
      case 'documents':
        return (
          <div className="space-y-6">
            {/* Hidden file inputs */}
            <input
              ref={resumeInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/gif,image/webp,application/pdf"
              onChange={(e) => handleDocumentUpload(e, 'resumeUrl', setUploadingResume, resumeInputRef)}
              className="hidden"
            />
            <input
              ref={idProofInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/gif,image/webp,application/pdf"
              onChange={(e) => handleDocumentUpload(e, 'idProofUrl', setUploadingIdProof, idProofInputRef)}
              className="hidden"
            />
            <input
              ref={addressProofInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/gif,image/webp,application/pdf"
              onChange={(e) => handleDocumentUpload(e, 'addressProofUrl', setUploadingAddressProof, addressProofInputRef)}
              className="hidden"
            />

            {/* Resume Upload */}
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-2 block">Resume / CV</label>
              {formData.resumeUrl ? (
                <div className="flex items-center gap-3 p-3 bg-slate-800 border border-slate-700 rounded-xl">
                  <div className="w-12 h-12 rounded-lg bg-indigo-500/20 flex items-center justify-center flex-shrink-0">
                    {formData.resumeUrl.endsWith('.pdf') ? (
                      <File className="w-6 h-6 text-indigo-400" />
                    ) : (
                      <Image className="w-6 h-6 text-indigo-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white truncate">{formData.resumeUrl.split('/').pop()}</p>
                    <a href={formData.resumeUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo-400 hover:underline">View document</a>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile('resumeUrl')}
                    className="p-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => resumeInputRef.current?.click()}
                  disabled={uploadingResume}
                  className="w-full p-4 border-2 border-dashed border-slate-700 rounded-xl hover:border-indigo-500/50 hover:bg-slate-800/50 transition-all flex flex-col items-center gap-2 text-slate-400 hover:text-indigo-400 disabled:opacity-50"
                >
                  {uploadingResume ? (
                    <>
                      <Loader2 className="w-6 h-6 animate-spin" />
                      <span className="text-sm">Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-6 h-6" />
                      <span className="text-sm font-medium">Upload Resume</span>
                      <span className="text-xs text-slate-500">Image or PDF (max 10MB)</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* ID Proof Upload */}
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-2 block">ID Proof (Aadhar/PAN)</label>
              {formData.idProofUrl ? (
                <div className="flex items-center gap-3 p-3 bg-slate-800 border border-slate-700 rounded-xl">
                  <div className="w-12 h-12 rounded-lg bg-green-500/20 flex items-center justify-center flex-shrink-0">
                    {formData.idProofUrl.endsWith('.pdf') ? (
                      <File className="w-6 h-6 text-green-400" />
                    ) : (
                      <Image className="w-6 h-6 text-green-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white truncate">{formData.idProofUrl.split('/').pop()}</p>
                    <a href={formData.idProofUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-green-400 hover:underline">View document</a>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile('idProofUrl')}
                    className="p-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => idProofInputRef.current?.click()}
                  disabled={uploadingIdProof}
                  className="w-full p-4 border-2 border-dashed border-slate-700 rounded-xl hover:border-green-500/50 hover:bg-slate-800/50 transition-all flex flex-col items-center gap-2 text-slate-400 hover:text-green-400 disabled:opacity-50"
                >
                  {uploadingIdProof ? (
                    <>
                      <Loader2 className="w-6 h-6 animate-spin" />
                      <span className="text-sm">Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-6 h-6" />
                      <span className="text-sm font-medium">Upload ID Proof</span>
                      <span className="text-xs text-slate-500">Image or PDF (max 10MB)</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Address Proof Upload */}
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-2 block">Address Proof</label>
              {formData.addressProofUrl ? (
                <div className="flex items-center gap-3 p-3 bg-slate-800 border border-slate-700 rounded-xl">
                  <div className="w-12 h-12 rounded-lg bg-amber-500/20 flex items-center justify-center flex-shrink-0">
                    {formData.addressProofUrl.endsWith('.pdf') ? (
                      <File className="w-6 h-6 text-amber-400" />
                    ) : (
                      <Image className="w-6 h-6 text-amber-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white truncate">{formData.addressProofUrl.split('/').pop()}</p>
                    <a href={formData.addressProofUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-amber-400 hover:underline">View document</a>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile('addressProofUrl')}
                    className="p-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => addressProofInputRef.current?.click()}
                  disabled={uploadingAddressProof}
                  className="w-full p-4 border-2 border-dashed border-slate-700 rounded-xl hover:border-amber-500/50 hover:bg-slate-800/50 transition-all flex flex-col items-center gap-2 text-slate-400 hover:text-amber-400 disabled:opacity-50"
                >
                  {uploadingAddressProof ? (
                    <>
                      <Loader2 className="w-6 h-6 animate-spin" />
                      <span className="text-sm">Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-6 h-6" />
                      <span className="text-sm font-medium">Upload Address Proof</span>
                      <span className="text-xs text-slate-500">Image or PDF (max 10MB)</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  const getStatusColor = (status?: StaffStatus) => {
    switch (status) {
      case 'active': return 'bg-green-500/10 text-green-500 border-green-500/20';
      case 'on_leave': return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
      case 'suspended': return 'bg-red-500/10 text-red-500 border-red-500/20';
      case 'terminated': return 'bg-red-900/20 text-red-400 border-red-800/20';
      case 'probation': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
      default: return 'bg-slate-500/10 text-slate-500 border-slate-500/20';
    }
  };

  const renderMillerDetailPanel = (employee: Employee) => (
    <div className="p-5 space-y-5">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="w-16 h-16 bg-slate-700 rounded-full flex items-center justify-center text-slate-300 flex-shrink-0">
          {employee.profileImage || employee.photoUrl ? (
            <img src={employee.profileImage || employee.photoUrl} alt={employee.displayName || employee.name} className="w-full h-full rounded-full object-cover" />
          ) : (
            <User className="w-8 h-8" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-white text-lg">{employee.displayName || employee.name}</h3>
            {(employee as any).isManager && <Star className="w-4 h-4 text-amber-400 fill-amber-400" />}
          </div>
          <p className="text-indigo-400 text-sm font-medium">{employee.designation || 'Staff'}</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs font-mono text-slate-500">{employee.employeeCode || employee.id}</span>
            <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border ${getStatusColor(employee.status)}`}>
              {employee.status || 'active'}
            </span>
          </div>
        </div>
      </div>

      <button
        onClick={() => handleOpenEdit(employee)}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-medium transition-colors"
      >
        <Edit2 className="w-4 h-4" />
        Edit Profile
      </button>

      {/* Contact */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Contact</h4>
        <div className="space-y-1.5 text-sm">
          <div className="flex items-center gap-2 text-slate-300">
            <Mail className="w-4 h-4 text-slate-500" />
            <span className="truncate">{employee.email || '-'}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <Phone className="w-4 h-4 text-slate-500" />
            <span>{employee.phone || '-'}</span>
          </div>
        </div>
      </div>

      {/* Employment */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Employment</h4>
        <div className="space-y-1.5 text-sm">
          <div className="flex items-center gap-2 text-slate-300">
            <Building2 className="w-4 h-4 text-slate-500" />
            <span>{employee.stores?.[0]?.storeName || getStoreName(employee.storeId)}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <Briefcase className="w-4 h-4 text-slate-500" />
            <span className="capitalize">{employee.employmentType?.replace('_', ' ') || 'Full Time'}</span>
          </div>
          {employee.hireDate && (
            <div className="flex items-center gap-2 text-slate-300">
              <Calendar className="w-4 h-4 text-slate-500" />
              <span>Since {new Date(employee.hireDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</span>
            </div>
          )}
        </div>
      </div>

      {/* Compensation */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Compensation</h4>
        <div className="space-y-1.5 text-sm">
          {employee.baseSalary ? (
            <div className="flex items-center gap-2 text-slate-300">
              <IndianRupee className="w-4 h-4 text-slate-500" />
              <span className="font-mono">₹{employee.baseSalary.toLocaleString('en-IN')}/mo</span>
            </div>
          ) : null}
          {employee.payType === 'commission_only' && employee.revenueSharePercentage ? (
            <div className="flex items-center gap-2 text-emerald-400">
              <Award className="w-4 h-4" />
              <span>Revenue: {employee.revenueSharePercentage}% staff / {100 - employee.revenueSharePercentage}% owner</span>
            </div>
          ) : employee.commissionTarget ? (
            <div className="flex items-center gap-2 text-green-400">
              <Award className="w-4 h-4" />
              <span>Target: ₹{Number(employee.commissionTarget).toLocaleString('en-IN')} | {employee.commissionRateAboveTarget}% / {employee.commissionRateBelowTarget}%</span>
            </div>
          ) : employee.commissionPercentage ? (
            <div className="flex items-center gap-2 text-green-400">
              <Award className="w-4 h-4" />
              <span>{employee.commissionPercentage}% commission</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Rating */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Rating</h4>
        <div className="flex items-center gap-2 text-yellow-400 text-sm">
          <Star className="w-4 h-4 fill-current" />
          <span>{(employee.rating ?? 0).toFixed(1)} ({employee.totalReviews || 0} reviews)</span>
        </div>
      </div>

      {/* Financial Summary */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Financial Summary</h4>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="bg-slate-900/50 rounded-lg p-2 text-center">
            <p className={`font-mono font-bold ${(employee.advanceBalance ?? 0) > 0 ? 'text-red-400' : 'text-slate-500'}`}>
              ₹{(employee.advanceBalance ?? 0).toLocaleString('en-IN')}
            </p>
            <p className="text-slate-500 mt-0.5">Advance</p>
          </div>
          <div className="bg-slate-900/50 rounded-lg p-2 text-center">
            <p className={`font-mono font-bold ${(employee.commissionPending ?? 0) > 0 ? 'text-green-400' : 'text-slate-500'}`}>
              ₹{(employee.commissionPending ?? 0).toLocaleString('en-IN')}
            </p>
            <p className="text-slate-500 mt-0.5">Pending</p>
          </div>
          <div className="bg-slate-900/50 rounded-lg p-2 text-center">
            <p className={`font-mono font-bold ${(employee.tipsPending ?? 0) > 0 ? 'text-yellow-400' : 'text-slate-500'}`}>
              ₹{(employee.tipsPending ?? 0).toLocaleString('en-IN')}
            </p>
            <p className="text-slate-500 mt-0.5">Tips</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-3">
            <Users className="w-6 h-6 text-indigo-400" /> Staff Directory
          </h2>
          <p className="text-slate-400 text-sm mt-1">Manage all employees across your franchise.</p>
        </div>
        <button
          onClick={handleOpenAdd}
          className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 shadow-lg shadow-indigo-600/20"
        >
          <UserPlus className="w-5 h-5" /> Add New Staff
        </button>
      </div>

      {/* Employee Overview Panel */}
      {viewingEmployee && !isAddMode && !editingEmployee && (
        <div className="bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden animate-in fade-in duration-300">
          <div className="flex items-center justify-between p-4 border-b border-slate-700">
            <h3 className="text-lg font-bold text-white">Employee Overview</h3>
            <button onClick={() => setViewingEmployee(null)} className="text-slate-400 hover:text-white p-1">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="max-h-[70vh] overflow-y-auto">
            {renderMillerDetailPanel(viewingEmployee)}
          </div>
        </div>
      )}

      {isAddMode && onboardingMode === 'wizard' && !editingEmployee && (
        <StaffQuickRegister
          stores={stores}
          onAddStaff={(employee) => {
            onAddStaff(employee);
          }}
          onClose={() => { setIsAddMode(false); setOnboardingMode('quick'); }}
          currentUser={currentUser}
        />
      )}

      {isAddMode && (onboardingMode !== 'wizard' || editingEmployee) && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto">
          <div className="bg-slate-900 w-full max-w-4xl rounded-3xl shadow-2xl border border-slate-700 my-8">
            <div className="flex justify-between items-center p-6 border-b border-slate-800">
              <div className="flex items-center gap-4">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  {editingEmployee ? <Edit2 className="w-5 h-5 text-indigo-400" /> : <UserPlus className="w-5 h-5 text-indigo-400" />}
                  {editingEmployee ? 'Edit Employee Profile' : 'Register New Employee'}
                </h3>
                {/* Mode Toggle - Only show for new employees */}
                {!editingEmployee && (
                  <div className="flex gap-1 bg-slate-800 p-1 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setOnboardingMode('quick')}
                      className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-1.5 ${
                        onboardingMode === 'quick'
                          ? 'bg-indigo-600 text-white shadow-lg'
                          : 'text-slate-400 hover:text-white hover:bg-slate-700'
                      }`}
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Quick Add
                    </button>
                    <button
                      type="button"
                      onClick={() => setOnboardingMode('invite')}
                      className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-1.5 ${
                        onboardingMode === 'invite'
                          ? 'bg-indigo-600 text-white shadow-lg'
                          : 'text-slate-400 hover:text-white hover:bg-slate-700'
                      }`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send Invite
                    </button>
                    <button
                      type="button"
                      onClick={() => setOnboardingMode('wizard')}
                      className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center gap-1.5 ${
                        onboardingMode === 'wizard'
                          ? 'bg-indigo-600 text-white shadow-lg'
                          : 'text-slate-400 hover:text-white hover:bg-slate-700'
                      }`}
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      Easy Setup
                    </button>
                  </div>
                )}
              </div>
              <button onClick={() => { setIsAddMode(false); setEditingEmployee(null); }} className="text-slate-500 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            
            <div className="flex border-b border-slate-800 overflow-x-auto">
              {tabs.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-bold whitespace-nowrap border-b-2 transition-all ${activeTab === tab.id ? 'text-indigo-400 border-indigo-400' : 'text-slate-500 border-transparent hover:text-slate-300'}`}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit}>
              <div className="p-6 max-h-[60vh] overflow-y-auto">
                {renderFormContent()}
              </div>

              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 p-4 sm:p-6 border-t border-slate-800">
                <div className="flex gap-2 justify-center sm:justify-start">
                  {activeTab !== 'basic' && (
                    <button
                      type="button"
                      onClick={() => {
                        const idx = tabs.findIndex(t => t.id === activeTab);
                        if (idx > 0) setActiveTab(tabs[idx - 1].id);
                      }}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold"
                    >
                      Previous
                    </button>
                  )}
                  {activeTab !== 'documents' && (
                    <button
                      type="button"
                      onClick={() => {
                        const idx = tabs.findIndex(t => t.id === activeTab);
                        if (idx < tabs.length - 1) setActiveTab(tabs[idx + 1].id);
                      }}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold flex items-center gap-1"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-center sm:justify-end gap-2 sm:gap-3 flex-wrap">
                  {/* Deactivate button - only show when editing and employee is active */}
                  {editingEmployee && editingEmployee.status !== 'terminated' && editingEmployee.status !== 'inactive' && (
                    <button
                      type="button"
                      onClick={() => setShowDeactivateModal(true)}
                      className="px-4 py-3 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-600/30 rounded-xl font-bold flex items-center gap-2 transition-colors"
                    >
                      <UserX className="w-5 h-5" /> Deactivate
                    </button>
                  )}
                  {/* Delete button - soft delete, removes from all views */}
                  {editingEmployee && (
                    <button
                      type="button"
                      onClick={() => setShowDeleteModal(true)}
                      className="p-3 bg-red-600/10 hover:bg-red-600 text-red-400 hover:text-white border border-red-600/30 rounded-xl transition-colors"
                      title="Delete Employee"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  )}
                  <button
                    type="submit"
                  disabled={inviteLoading}
                  className={`px-6 py-3 text-white rounded-xl font-bold flex items-center gap-2 shadow-lg transition-colors ${
                    inviteLoading
                      ? 'bg-slate-600 cursor-not-allowed'
                      : 'bg-indigo-600 hover:bg-indigo-500'
                  }`}
                >
                  {inviteLoading ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin" /> Sending...
                    </>
                  ) : editingEmployee ? (
                    <>
                      <Save className="w-5 h-5" /> Save Changes
                    </>
                  ) : onboardingMode === 'invite' ? (
                    <>
                      <Send className="w-5 h-5" /> Send Invitation
                    </>
                  ) : (
                    <>
                      <Save className="w-5 h-5" /> Create Profile
                    </>
                  )}
                </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivation/Termination Modal */}
      {showDeactivateModal && editingEmployee && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl border border-slate-700">
            <div className="p-6 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-red-600/20 rounded-xl flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-red-400" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">Deactivate Employee</h3>
                  <p className="text-slate-400 text-sm">{editingEmployee.displayName || editingEmployee.name}</p>
                </div>
              </div>
            </div>
            
            <div className="p-6 space-y-4">
              <p className="text-slate-300 text-sm">
                Choose an action for this employee. This can be reversed later if needed.
              </p>
              
              {/* Action Selection */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Action</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeactivateAction('inactive')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      deactivateAction === 'inactive'
                        ? 'bg-amber-600/20 border-amber-500 text-amber-400'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span className="font-bold block">Deactivate</span>
                    <span className="text-xs opacity-70">Temporarily inactive</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeactivateAction('terminated')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      deactivateAction === 'terminated'
                        ? 'bg-red-600/20 border-red-500 text-red-400'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span className="font-bold block">Terminate/Resign</span>
                    <span className="text-xs opacity-70">Left the company</span>
                  </button>
                </div>
              </div>

              {/* Reason */}
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1 mb-1 block">
                  Reason {deactivateAction === 'terminated' ? '*' : '(Optional)'}
                </label>
                <textarea
                  value={deactivateReason}
                  onChange={(e) => setDeactivateReason(e.target.value)}
                  placeholder={deactivateAction === 'terminated' ? 'e.g., Resigned, Found new opportunity, Performance issues...' : 'e.g., On extended leave, Personal reasons...'}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-3 px-4 text-white focus:border-indigo-500 outline-none"
                  rows={3}
                />
              </div>

              {deactivateAction === 'terminated' && (
                <div className="bg-red-900/20 border border-red-800 rounded-xl p-3">
                  <p className="text-red-400 text-sm flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    This will record today as the termination date. The employee will no longer appear in active staff lists.
                  </p>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-slate-800 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowDeactivateModal(false);
                  setDeactivateReason('');
                  setDeactivateAction('inactive');
                }}
                className="flex-1 px-4 py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeactivateEmployee}
                disabled={isDeactivating || (deactivateAction === 'terminated' && !deactivateReason.trim())}
                className={`flex-1 px-4 py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors ${
                  deactivateAction === 'terminated'
                    ? 'bg-red-600 hover:bg-red-500 text-white'
                    : 'bg-amber-600 hover:bg-amber-500 text-white'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {isDeactivating ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" /> Processing...
                  </>
                ) : (
                  <>
                    <UserX className="w-5 h-5" /> 
                    {deactivateAction === 'terminated' ? 'Terminate Employee' : 'Deactivate Employee'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Employee Confirmation Modal */}
      {showDeleteModal && editingEmployee && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 w-full max-w-sm rounded-2xl shadow-2xl border border-red-500/30 p-6">
            <div className="text-center mb-5">
              <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-8 h-8 text-red-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-1">Delete Employee?</h3>
              <p className="text-slate-400 text-sm">
                <span className="text-white font-semibold">{editingEmployee.displayName || editingEmployee.name}</span> will be permanently removed from all views.
              </p>
            </div>
            <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-3 mb-5 text-xs text-red-300 space-y-1">
              <p>This will:</p>
              <p>- Remove from staff list and all dropdowns</p>
              <p>- Auto clock-out if currently clocked in</p>
              <p>- Deactivate their login account</p>
              <p>- Historical data (services, revenue) is preserved</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl border border-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  setDeleteLoading(true);
                  try {
                    const staffId = editingEmployee.id || editingEmployee.staffId;
                    const res = await fetch(`/api/staff/${staffId}?businessId=${currentUser?.businessId}`, { method: 'DELETE' });
                    if (res.ok) {
                      setShowDeleteModal(false);
                      setIsAddMode(false);
                      setEditingEmployee(null);
                      // Refresh staff list
                      window.location.reload();
                    }
                  } catch {}
                  setDeleteLoading(false);
                }}
                disabled={deleteLoading}
                className="flex-1 py-3 bg-red-600 hover:bg-red-500 disabled:bg-slate-700 text-white font-bold rounded-xl flex items-center justify-center gap-2"
              >
                {deleteLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pending Invitations Section */}
      {pendingInvitations.length > 0 && (
        <div className="mb-6">
          <h3 className="text-lg font-bold text-slate-300 mb-3 flex items-center gap-2">
            <Mail className="w-5 h-5 text-amber-400" />
            Pending Invitations ({pendingInvitations.length})
          </h3>
          <div className="grid gap-3">
            {pendingInvitations.map(inv => (
              <div
                key={inv.id}
                className="bg-slate-800/50 p-4 rounded-xl border border-amber-700/30 hover:border-amber-600/50 transition-colors"
              >
                <div className="flex flex-col sm:flex-row justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-white font-medium">{inv.email}</span>
                      {inv.designation && (
                        <span className="text-xs px-2 py-0.5 bg-slate-700 rounded-full text-slate-300">
                          {inv.designation}
                        </span>
                      )}
                    </div>
                    <div className="text-slate-500 text-sm mt-1 flex items-center gap-2 flex-wrap">
                      {inv.storeName && <span>{inv.storeName}</span>}
                      {inv.storeName && <span className="text-slate-600">•</span>}
                      <span>Expires {formatDate(inv.expiresAt)}</span>
                      {inv.invitedByName && (
                        <>
                          <span className="text-slate-600">•</span>
                          <span>Invited by {inv.invitedByName}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2 items-center">
                    <button
                      onClick={() => copyInviteUrl(inv.token, inv.id)}
                      disabled={inviteLoading}
                      className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 ${
                        copiedUrl === inv.id
                          ? 'bg-green-600 text-white'
                          : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
                      }`}
                      title="Copy invite link"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedUrl === inv.id ? 'Copied!' : 'Copy Link'}
                    </button>
                    <button
                      onClick={() => resendInvite(inv.id)}
                      disabled={inviteLoading}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Resend invitation"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${inviteLoading ? 'animate-spin' : ''}`} />
                      Resend
                    </button>
                    <button
                      onClick={() => cancelInvite(inv.id)}
                      disabled={inviteLoading}
                      className="px-3 py-1.5 bg-red-600/20 hover:bg-red-600/40 text-red-400 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Cancel invitation"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
          <input
            type="text"
            placeholder="Search by name, ID, email, or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-2xl py-3 pl-12 pr-4 text-white focus:border-indigo-500 outline-none"
          />
        </div>
        <div className="relative">
          <Building2 className="absolute left-3 top-3.5 w-4 h-4 text-slate-500 pointer-events-none" />
          <select
            value={filterByStore}
            onChange={(e) => setFilterByStore(e.target.value)}
            className={`appearance-none bg-slate-800 border rounded-2xl py-3 pl-9 pr-8 font-medium transition-all cursor-pointer ${
              filterByStore
                ? 'border-indigo-500/50 text-indigo-400'
                : 'border-slate-700 text-slate-400 hover:border-slate-600'
            }`}
          >
            <option value="">All Stores</option>
            {stores.map(store => (
              <option key={store.storeId || store.id} value={store.storeId || store.id}>{store.name}</option>
            ))}
          </select>
          <ChevronRight className="absolute right-3 top-3.5 w-4 h-4 text-slate-500 pointer-events-none rotate-90" />
        </div>
        <button
          onClick={() => setFilterByManager(!filterByManager)}
          className={`flex items-center gap-2 px-4 py-3 rounded-2xl border transition-all font-medium whitespace-nowrap ${
            filterByManager
              ? 'bg-amber-500/20 border-amber-500/50 text-amber-400'
              : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'
          }`}
        >
          <Shield className="w-4 h-4" />
          Managers Only
        </button>
        {/* View mode toggle */}
        <div className="flex bg-slate-800 border border-slate-700 rounded-2xl p-1 sm:ml-auto self-stretch sm:self-auto">
          <button
            onClick={() => setViewMode('grid')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all flex-1 sm:flex-initial ${
              viewMode === 'grid' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-300'
            }`}
          >
            <Grid2X2 className="w-4 h-4" />
            Grid
          </button>
          <button
            onClick={() => setViewMode('hierarchy')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all flex-1 sm:flex-initial ${
              viewMode === 'hierarchy' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-300'
            }`}
          >
            <Columns3 className="w-4 h-4" />
            Hierarchy
          </button>
        </div>
      </div>

      {filteredStaff.length === 0 ? (
        <div className="text-center py-10 text-slate-500 bg-slate-800/30 rounded-2xl border border-dashed border-slate-700">
          <Users className="w-10 h-10 mx-auto mb-3 opacity-50" />
          <p>No staff members found matching your search.</p>
        </div>
      ) : viewMode === 'grid' ? (
        /* ─── Grid View: grouped by store ─── */
        <div className="space-y-6">
          {staffByStore.map(group => (
            <div key={group.storeId}>
              <div className="flex items-center gap-2 mb-3">
                <Building2 className="w-4 h-4 text-indigo-400" />
                <h3 className="text-white font-bold text-sm">{group.storeName}</h3>
                <span className="text-slate-500 text-xs">({group.staff.length})</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {group.staff.map(employee => (
                  <button
                    key={employee.id}
                    onClick={() => setViewingEmployee(employee)}
                    className="bg-slate-800 border border-slate-700 rounded-2xl p-4 hover:border-indigo-500/50 transition-all text-left group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-slate-700 rounded-full flex items-center justify-center text-slate-300 flex-shrink-0">
                        {employee.profileImage || employee.photoUrl ? (
                          <img src={employee.profileImage || employee.photoUrl} alt={employee.displayName || employee.name} className="w-full h-full rounded-full object-cover" />
                        ) : (
                          <User className="w-5 h-5" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-white text-sm truncate">{employee.displayName || employee.name}</h4>
                          {(employee as any).isManager && (
                            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 flex-shrink-0" />
                          )}
                        </div>
                        <p className="text-indigo-400 text-xs font-medium truncate">{employee.designation || 'Staff'}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider border flex-shrink-0 ${getStatusColor(employee.status)}`}>
                        {employee.status || 'active'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* ─── Hierarchy View: Miller Columns ─── */
        <>
          {/* Desktop: 3-column layout */}
          <div className="hidden md:grid grid-cols-[260px_300px_1fr] gap-0 bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden" style={{ minHeight: '500px' }}>
            {/* Column 1: Stores */}
            <div className="border-r border-slate-700 overflow-y-auto">
              <div className="px-3 py-2 border-b border-slate-700 bg-slate-800/80 sticky top-0">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Stores</span>
              </div>
              {staffByStore.map(group => (
                <button
                  key={group.storeId}
                  onClick={() => { setMillerSelectedStoreId(group.storeId); setMillerSelectedEmployee(null); }}
                  className={`w-full flex items-center gap-3 px-3 py-3 text-left transition-colors border-b border-slate-700/50 ${
                    millerSelectedStoreId === group.storeId
                      ? 'bg-indigo-600/20 text-white'
                      : 'text-slate-300 hover:bg-slate-700/50'
                  }`}
                >
                  <Building2 className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{group.storeName}</p>
                    <p className="text-xs text-slate-500">{group.staff.length} staff</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
                </button>
              ))}
            </div>

            {/* Column 2: Staff in selected store */}
            <div className="border-r border-slate-700 overflow-y-auto">
              <div className="px-3 py-2 border-b border-slate-700 bg-slate-800/80 sticky top-0">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Staff</span>
              </div>
              {millerSelectedStoreId ? (
                millerStoreStaff.length > 0 ? (
                  millerStoreStaff.map(employee => (
                    <button
                      key={employee.id}
                      onClick={() => setMillerSelectedEmployee(employee)}
                      className={`w-full flex items-center gap-3 px-3 py-3 text-left transition-colors border-b border-slate-700/50 ${
                        millerSelectedEmployee?.id === employee.id
                          ? 'bg-indigo-600/20 text-white'
                          : 'text-slate-300 hover:bg-slate-700/50'
                      }`}
                    >
                      <div className="w-8 h-8 bg-slate-700 rounded-full flex items-center justify-center flex-shrink-0">
                        {employee.profileImage || employee.photoUrl ? (
                          <img src={employee.profileImage || employee.photoUrl} alt={employee.displayName || employee.name} className="w-full h-full rounded-full object-cover" />
                        ) : (
                          <User className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-medium truncate">{employee.displayName || employee.name}</p>
                          {(employee as any).isManager && <Star className="w-3 h-3 text-amber-400 fill-amber-400 flex-shrink-0" />}
                        </div>
                        <p className="text-xs text-slate-500 truncate">{employee.designation || 'Staff'}</p>
                      </div>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase border flex-shrink-0 ${getStatusColor(employee.status)}`}>
                        {employee.status || 'active'}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    </button>
                  ))
                ) : (
                  <div className="p-4 text-center text-slate-500 text-sm">No staff in this store</div>
                )
              ) : (
                <div className="flex items-center justify-center h-full text-slate-500 text-sm">
                  <p>Select a store</p>
                </div>
              )}
            </div>

            {/* Column 3: Detail panel */}
            <div className="overflow-y-auto">
              <div className="px-3 py-2 border-b border-slate-700 bg-slate-800/80 sticky top-0">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Profile</span>
              </div>
              {millerSelectedEmployee ? (
                renderMillerDetailPanel(millerSelectedEmployee)
              ) : (
                <div className="flex items-center justify-center h-full text-slate-500 text-sm">
                  <p>Select a staff member</p>
                </div>
              )}
            </div>
          </div>

          {/* Mobile: single column at a time */}
          <div className="md:hidden">
            {millerMobileColumn === 'stores' && (
              <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-700">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Stores</span>
                </div>
                {staffByStore.map(group => (
                  <button
                    key={group.storeId}
                    onClick={() => { setMillerSelectedStoreId(group.storeId); setMillerSelectedEmployee(null); setMillerMobileColumn('staff'); }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left text-slate-300 hover:bg-slate-700/50 transition-colors border-b border-slate-700/50"
                  >
                    <Building2 className="w-4 h-4 text-slate-400" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{group.storeName}</p>
                      <p className="text-xs text-slate-500">{group.staff.length} staff</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </button>
                ))}
              </div>
            )}

            {millerMobileColumn === 'staff' && (
              <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-700 flex items-center gap-2">
                  <button onClick={() => setMillerMobileColumn('stores')} className="p-1 hover:bg-slate-700 rounded-lg transition-colors">
                    <ArrowLeft className="w-4 h-4 text-slate-400" />
                  </button>
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    {staffByStore.find(g => g.storeId === millerSelectedStoreId)?.storeName || 'Staff'}
                  </span>
                </div>
                {millerStoreStaff.map(employee => (
                  <button
                    key={employee.id}
                    onClick={() => { setMillerSelectedEmployee(employee); setMillerMobileColumn('detail'); }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left text-slate-300 hover:bg-slate-700/50 transition-colors border-b border-slate-700/50"
                  >
                    <div className="w-8 h-8 bg-slate-700 rounded-full flex items-center justify-center flex-shrink-0">
                      {employee.profileImage || employee.photoUrl ? (
                        <img src={employee.profileImage || employee.photoUrl} alt={employee.displayName || employee.name} className="w-full h-full rounded-full object-cover" />
                      ) : (
                        <User className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium">{employee.displayName || employee.name}</p>
                        {(employee as any).isManager && <Star className="w-3 h-3 text-amber-400 fill-amber-400" />}
                      </div>
                      <p className="text-xs text-slate-500">{employee.designation || 'Staff'}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </button>
                ))}
              </div>
            )}

            {millerMobileColumn === 'detail' && millerSelectedEmployee && (
              <div className="bg-slate-800 border border-slate-700 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-700 flex items-center gap-2">
                  <button onClick={() => setMillerMobileColumn('staff')} className="p-1 hover:bg-slate-700 rounded-lg transition-colors">
                    <ArrowLeft className="w-4 h-4 text-slate-400" />
                  </button>
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Profile</span>
                </div>
                {renderMillerDetailPanel(millerSelectedEmployee)}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
