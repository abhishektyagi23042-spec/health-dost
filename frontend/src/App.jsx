import { useState, useRef, useEffect } from 'react'
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp, collection, query, where, getDocs } from 'firebase/firestore'
import { db } from './lib/firebase'
import { normalizePatientId } from './lib/idUtils'
import Dashboard from './pages/Dashboard'
import CloudHistory from './pages/CloudHistory'
import OfflineSync from './pages/OfflineSync'
import Appointments from './pages/Appointments'
import DoctorPortal from './pages/DoctorPortal'
import VirtualKeyboard from './components/VirtualKeyboard'

const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD || 'admin123'

function PasswordInput({ value, onChange, placeholder = '••••••••', autoComplete, className = '', wrapperClassName = 'w-full' }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className={`relative ${wrapperClassName}`}>
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={`w-full pr-9 ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide password' : 'Show password'}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer p-0.5"
      >
        {visible ? (
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        ) : (
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  )
}

function WelcomeScreen({ onNewPatient, onExistingPatient, onDoctorLogin, onOfflineGuest, onSyncOffline, onAdmin, onExitApp }) {
  return (
    <div className="flex-1 flex items-start justify-center px-12 pt-0">
      <div className="bg-white rounded-xl shadow-lg px-8 py-8 w-full max-w-xl">
        <h1 className="font-['Space_Grotesk'] text-[24px] leading-[30px] text-[#2d3035] font-bold mb-6">Welcome</h1>
        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={onNewPatient}
            className="py-3 px-3 bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors text-center text-sm"
          >
            New Patient
          </button>
          <button
            onClick={onExistingPatient}
            className="py-3 px-3 bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors text-center text-sm"
          >
            Existing Patient
          </button>
          <button
            onClick={onDoctorLogin}
            className="py-3 px-3 bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors text-center text-sm"
          >
            Doctor Login
          </button>
          <button
            onClick={onOfflineGuest}
            className="py-3 px-3 bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors text-center text-sm"
          >
            Offline Guest
          </button>
          <button
            onClick={onSyncOffline}
            className="py-3 px-3 bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors text-center text-sm"
          >
            Sync Offline
          </button>
          <button
            onClick={onExitApp}
            className="py-3 px-3 bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors text-center text-sm"
          >
            Exit App
          </button>
          <button
            onClick={onAdmin}
            className="col-span-3 py-2.5 px-3 bg-[#3F215D] text-white font-medium rounded-lg hover:bg-[#4e2b72] transition-colors text-center text-sm cursor-pointer"
          >
            Admin
          </button>
        </div>
      </div>
    </div>
  )
}

function OfflineGuestScreen({ onBack, onStartGuest, onShowMessage }) {
  const [name, setName] = useState('')
  const [gender, setGender] = useState('')
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')

  function handleSubmit(e) {
    e.preventDefault()
    const normalizedName = normalizePatientId(name)
    if (!normalizedName || normalizedName === 'patient_unknown') {
      onShowMessage?.('Please enter a valid patient name.')
      return
    }
    const genderTrimmed = gender.trim()
    if (!genderTrimmed || !/^[a-zA-Z\s]+$/.test(genderTrimmed)) {
      onShowMessage?.('Please enter valid gender.')
      return
    }
    const heightTrimmed = height.trim()
    const weightTrimmed = weight.trim()
    const heightNum = Number(heightTrimmed)
    const weightNum = Number(weightTrimmed)
    if (
      heightTrimmed === '' ||
      weightTrimmed === '' ||
      Number.isNaN(heightNum) ||
      Number.isNaN(weightNum) ||
      !Number.isFinite(heightNum) ||
      !Number.isFinite(weightNum)
    ) {
      onShowMessage?.('Please enter valid numbers for height and weight.')
      return
    }

    onStartGuest?.({
      patientId: `guest_${normalizedName}`,
      patientProfile: {
        name: name.trim(),
        gender: genderTrimmed,
        height_cm: heightNum,
        weight_kg: weightNum,
        createdAt: new Date(),
        sessionHistory: [],
      },
    })
  }

  return (
    <div className="flex-1 flex items-start justify-center px-12 pt-0 min-h-0">
      <div className="bg-white rounded-xl shadow-lg px-10 py-7 w-full max-w-xl shrink-0">
        <h1 className="font-['Space_Grotesk'] text-[24px] leading-[30px] text-[#2d3035] font-bold mb-6">Offline Guest Login</h1>
        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="flex items-center gap-3">
            <div className="w-36 shrink-0">
              <label className="inline-block px-2.5 py-1 bg-[#E0F2E0] text-[#1E6F5C] text-xs font-medium rounded-md w-fit">
                Patient Name
              </label>
            </div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Allen Doe"
              className="flex-1 px-2.5 py-1.5 text-sm bg-white border-2 border-[#7e42ba] rounded-md text-[#2d3035] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-36 shrink-0">
              <label className="inline-block px-2.5 py-1 bg-[#E0F2E0] text-[#1E6F5C] text-xs font-medium rounded-md w-fit">
                Patient Gender
              </label>
            </div>
            <input
              type="text"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              placeholder="Male"
              className="flex-1 px-2.5 py-1.5 text-sm bg-white border-2 border-[#7e42ba] rounded-md text-[#2d3035] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-36 shrink-0">
              <label className="inline-block px-2.5 py-1 bg-[#E0F2E0] text-[#1E6F5C] text-xs font-medium rounded-md w-fit">
                Patient Weight (kg)
              </label>
            </div>
            <input
              type="text"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="75"
              className="flex-1 px-2.5 py-1.5 text-sm bg-white border-2 border-[#7e42ba] rounded-md text-[#2d3035] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-36 shrink-0">
              <label className="inline-block px-2.5 py-1 bg-[#E0F2E0] text-[#1E6F5C] text-xs font-medium rounded-md w-fit">
                Patient Height (cm)
              </label>
            </div>
            <input
              type="text"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              placeholder="175"
              className="flex-1 px-2.5 py-1.5 text-sm bg-white border-2 border-[#7e42ba] rounded-md text-[#2d3035] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
            />
          </div>
          <div className="flex gap-6 pt-6">
            <button
              type="submit"
              className="flex-1 py-3.5 px-8 text-sm bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors"
            >
              Start Offline
            </button>
            <button
              type="button"
              onClick={onBack}
              className="flex-1 py-3.5 px-8 text-sm bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors"
            >
              Back
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function RegisterScreen({ onBack, onRegisterSuccess, onShowMessage }) {
  const [name, setName] = useState('')
  const [gender, setGender] = useState('')
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    const patientId = normalizePatientId(name)
    if (!patientId || patientId === 'patient_unknown') {
      onShowMessage?.('Please enter a valid patient name.')
      return
    }
    const genderTrimmed = gender.trim()
    if (!genderTrimmed || !/^[a-zA-Z\s]+$/.test(genderTrimmed)) {
      onShowMessage?.('Please enter valid gender.')
      return
    }
    const heightTrimmed = height.trim()
    const weightTrimmed = weight.trim()
    const heightNum = Number(heightTrimmed)
    const weightNum = Number(weightTrimmed)
    if (
      heightTrimmed === '' ||
      weightTrimmed === '' ||
      Number.isNaN(heightNum) ||
      Number.isNaN(weightNum) ||
      !Number.isFinite(heightNum) ||
      !Number.isFinite(weightNum)
    ) {
      onShowMessage?.('Please enter valid numbers for height and weight.')
      return
    }
    setLoading(true)
    try {
      const patientRef = doc(db, 'patients', patientId)
      const snapshot = await getDoc(patientRef)
      if (snapshot.exists()) {
        onShowMessage?.('Patient already registered')
        return
      }
      await setDoc(patientRef, {
        name: name.trim(),
        gender: genderTrimmed,
        height_cm: heightNum,
        weight_kg: weightNum,
        createdAt: serverTimestamp(),
        // Cloud history support: initialize empty session history and updatedAt
        sessionHistory: [],
        updatedAt: serverTimestamp(),
      })
      onRegisterSuccess?.()
    } catch (err) {
      const msg = err?.message ?? ''
      onShowMessage?.(
        msg.includes('client is offline') ? 'Failed to connect to server' : msg || 'Registration failed'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex-1 flex items-start justify-center px-12 pt-0 min-h-0">
      <div className="bg-white rounded-xl shadow-lg px-10 py-7 w-full max-w-xl shrink-0">
        <h1 className="font-['Space_Grotesk'] text-[24px] leading-[30px] text-[#2d3035] font-bold mb-6">Register New Patient</h1>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="flex items-center gap-3">
            <div className="w-36 shrink-0">
              <label className="inline-block px-2.5 py-1 bg-[#E0F2E0] text-[#1E6F5C] text-xs font-medium rounded-md w-fit">
                Patient Name
              </label>
            </div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Allen Doe"
              className="flex-1 px-2.5 py-1.5 text-sm bg-white border-2 border-[#7e42ba] rounded-md text-[#2d3035] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-36 shrink-0">
              <label className="inline-block px-2.5 py-1 bg-[#E0F2E0] text-[#1E6F5C] text-xs font-medium rounded-md w-fit">
                Patient Gender
              </label>
            </div>
            <input
              type="text"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              placeholder="Male"
              className="flex-1 px-2.5 py-1.5 text-sm bg-white border-2 border-[#7e42ba] rounded-md text-[#2d3035] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-36 shrink-0">
              <label className="inline-block px-2.5 py-1 bg-[#E0F2E0] text-[#1E6F5C] text-xs font-medium rounded-md w-fit">
                Patient Weight (kg)
              </label>
            </div>
            <input
              type="text"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="75"
              className="flex-1 px-2.5 py-1.5 text-sm bg-white border-2 border-[#7e42ba] rounded-md text-[#2d3035] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-36 shrink-0">
              <label className="inline-block px-2.5 py-1 bg-[#E0F2E0] text-[#1E6F5C] text-xs font-medium rounded-md w-fit">
                Patient Height (cm)
              </label>
            </div>
            <input
              type="text"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              placeholder="175"
              className="flex-1 px-2.5 py-1.5 text-sm bg-white border-2 border-[#7e42ba] rounded-md text-[#2d3035] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
            />
          </div>

          <div className="flex gap-6 pt-6">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3.5 px-8 text-sm bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? 'Registering…' : 'Register'}
            </button>
            <button
              type="button"
              onClick={onBack}
              disabled={loading}
              className="flex-1 py-3.5 px-8 text-sm bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Back
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function LoginScreen({ onBack, onLoginSuccess, onShowMessage }) {
  const [patientName, setPatientName] = useState('')
  const [nurseName, setNurseName] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    const patientId = normalizePatientId(patientName)
    if (!patientId || patientId === 'patient_unknown') {
      onShowMessage?.('Please enter a valid patient name.')
      return
    }
    const nurseNameTrimmed = nurseName.trim()
    if (!nurseNameTrimmed || !/^[a-zA-Z\s]+$/.test(nurseNameTrimmed)) {
      onShowMessage?.('Please enter valid nurse name')
      return
    }
    setLoading(true)
    try {
      const patientRef = doc(db, 'patients', patientId)
      const snapshot = await getDoc(patientRef)
      if (!snapshot.exists()) {
        onShowMessage?.('Patient not found')
        return
      }
      onLoginSuccess?.(patientId, nurseNameTrimmed)
    } catch (err) {
      const msg = err?.message ?? ''
      onShowMessage?.(
        msg.includes('client is offline') ? 'Failed to connect to server' : msg || 'Login failed'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex-1 flex items-start justify-center px-12 pt-0 min-h-0">
      <div className="bg-white rounded-xl shadow-lg px-10 py-7 w-full max-w-xl shrink-0">
        <h1 className="font-['Space_Grotesk'] text-[24px] leading-[30px] text-[#2d3035] font-bold mb-6">Enter Existing Patient</h1>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="flex items-center gap-3">
            <div className="w-36 shrink-0">
              <label className="inline-block px-2.5 py-1 bg-[#E0F2E0] text-[#1E6F5C] text-xs font-medium rounded-md w-fit">
                Patient Name
              </label>
            </div>
            <input
              type="text"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="Allen Doe"
              className="flex-1 px-2.5 py-1.5 text-sm bg-white border-2 border-[#7e42ba] rounded-md text-[#2d3035] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
            />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-36 shrink-0">
              <label className="inline-block px-2.5 py-1 bg-[#E0F2E0] text-[#1E6F5C] text-xs font-medium rounded-md w-fit">
                Nurse Name
              </label>
            </div>
            <input
              type="text"
              value={nurseName}
              onChange={(e) => setNurseName(e.target.value)}
              placeholder="Sally Page"
              className="flex-1 px-2.5 py-1.5 text-sm bg-white border-2 border-[#7e42ba] rounded-md text-[#2d3035] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
            />
          </div>

          <div className="flex gap-6 pt-6">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3.5 px-8 text-sm bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? 'Checking…' : 'Start'}
            </button>
            <button
              type="button"
              onClick={onBack}
              disabled={loading}
              className="flex-1 py-3.5 px-8 text-sm bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Back
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function AdminScreen({ onBack, onShowMessage }) {
  const [unlocked, setUnlocked] = useState(false)
  const [adminPass, setAdminPass] = useState('')
  const [doctors, setDoctors] = useState([])
  const [loadingList, setLoadingList] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [doctorId, setDoctorId] = useState('')
  const [name, setName] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [pass, setPass] = useState('')

  async function loadDoctors() {
    setLoadingList(true)
    try {
      const snap = await getDocs(collection(db, 'doctors'))
      const list = []
      snap.forEach((d) => {
        const data = d.data() || {}
        list.push({
          docId: d.id,
          id: String(data.id || d.id),
          name: data.name || d.id,
          specialty: data.specialty || '',
        })
      })
      list.sort((a, b) => a.name.localeCompare(b.name))
      setDoctors(list)
    } catch (err) {
      onShowMessage?.(err?.message || 'Failed to load doctors')
    } finally {
      setLoadingList(false)
    }
  }

  useEffect(() => {
    if (unlocked) {
      loadDoctors()
    }
  }, [unlocked])

  function handleAdminUnlock(e) {
    e.preventDefault()
    if (!adminPass.trim()) {
      onShowMessage?.('Please enter Admin password.')
      return
    }
    if (adminPass === ADMIN_PASSWORD) {
      setUnlocked(true)
      setAdminPass('')
    } else {
      onShowMessage?.('Incorrect admin password.')
    }
  }

  async function handleAddDoctor(e) {
    e.preventDefault()
    const cleanId = doctorId.trim()
    const cleanName = name.trim()
    const cleanSpecialty = specialty.trim()
    const cleanPass = pass.trim()

    if (!cleanId || !cleanName || !cleanPass) {
      onShowMessage?.('Doctor ID, Name, and Password/PIN are required.')
      return
    }
    if (cleanId.includes('/')) {
      onShowMessage?.('Doctor ID cannot contain "/".')
      return
    }

    setSaving(true)
    try {
      await setDoc(doc(db, 'doctors', cleanId), {
        id: cleanId,
        name: cleanName,
        specialty: cleanSpecialty,
        role: 'doctor',
        pass: cleanPass,
        createdAt: serverTimestamp(),
      })
      setDoctorId('')
      setName('')
      setSpecialty('')
      setPass('')
      onShowMessage?.(`Added ${cleanName}`)
      await loadDoctors()
    } catch (err) {
      onShowMessage?.(err?.message || 'Failed to add doctor')
    } finally {
      setSaving(false)
    }
  }

  async function handleRemoveDoctor(docItem) {
    if (!docItem?.docId) return
    setDeletingId(docItem.docId)
    try {
      await deleteDoc(doc(db, 'doctors', docItem.docId))
      setDoctors((prev) => prev.filter((d) => d.docId !== docItem.docId))
      onShowMessage?.(`Removed ${docItem.name}`)
    } catch (err) {
      onShowMessage?.(err?.message || 'Failed to remove doctor')
    } finally {
      setDeletingId(null)
    }
  }

  if (!unlocked) {
    return (
      <div className="flex-1 flex items-start justify-center px-12 pt-0 min-h-0">
        <div className="bg-white rounded-xl shadow-lg px-10 py-7 w-full max-w-xl shrink-0">
          <div className="flex items-center justify-between mb-6">
            <h1 className="font-['Space_Grotesk'] text-[24px] leading-[30px] text-[#2d3035] font-bold">
              Admin Login
            </h1>
            <span className="text-xs font-semibold px-2.5 py-1 bg-[#ebddfa] text-[#7e42ba] rounded-full">
              Protected
            </span>
          </div>
          <form className="space-y-5" onSubmit={handleAdminUnlock}>
            <div className="flex items-center gap-3">
              <div className="w-36 shrink-0">
                <label className="inline-block px-2.5 py-1 bg-[#E0F2E0] text-[#1E6F5C] text-xs font-medium rounded-md w-fit">
                  Admin Password
                </label>
              </div>
              <PasswordInput
                wrapperClassName="flex-1"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="px-2.5 py-1.5 text-sm bg-white border-2 border-[#7e42ba] rounded-md text-[#2d3035] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
              />
            </div>
            <div className="flex gap-6 pt-3">
              <button
                type="submit"
                className="flex-1 py-3.5 px-8 text-sm bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors cursor-pointer"
              >
                Unlock Admin
              </button>
              <button
                type="button"
                onClick={onBack}
                className="flex-1 py-3.5 px-8 text-sm bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors cursor-pointer"
              >
                Back
              </button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 flex items-start justify-center px-8 pt-0 min-h-0 overflow-auto pb-6">
      <div className="bg-white rounded-xl shadow-lg px-8 py-6 w-full max-w-3xl shrink-0 flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <h1 className="font-['Space_Grotesk'] text-[22px] leading-[28px] text-[#2d3035] font-bold">
            Admin – Manage Doctors
          </h1>
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Back
          </button>
        </div>

        <form onSubmit={handleAddDoctor} className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <input
            type="text"
            value={doctorId}
            onChange={(e) => setDoctorId(e.target.value)}
            placeholder="Doctor ID (e.g. doc_sharma) *"
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#2d3035] bg-white focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
          />
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full Name (e.g. Dr. Sharma) *"
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#2d3035] bg-white focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
          />
          <input
            type="text"
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            placeholder="Specialty (optional)"
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#2d3035] bg-white focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
          />
          <PasswordInput
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            placeholder="Password / PIN *"
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm text-[#2d3035] bg-white focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
          />
          <div className="col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#ebddfa] hover:bg-[#E0C8FF] text-sm font-medium text-[#2d3035] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Adding…' : 'Add Doctor'}
            </button>
          </div>
        </form>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="font-['Space_Grotesk'] text-sm font-semibold text-[#2d3035]">
              Registered Doctors ({doctors.length})
            </h2>
            <button
              type="button"
              onClick={loadDoctors}
              disabled={loadingList}
              className="text-xs text-[#7e42ba] hover:underline disabled:opacity-50 cursor-pointer"
            >
              {loadingList ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>

          {loadingList && doctors.length === 0 ? (
            <div className="text-sm text-slate-500 py-4 text-center">Loading doctors…</div>
          ) : doctors.length === 0 ? (
            <div className="text-sm text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
              No doctors found in database.
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-200 border border-slate-200 rounded-xl">
              {doctors.map((d) => (
                <div key={d.docId} className="flex items-center justify-between px-4 py-2.5 bg-white">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#2d3035] truncate">{d.name}</div>
                    <div className="text-xs text-slate-500 truncate">
                      ID: {d.id}{d.specialty ? ` • ${d.specialty}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveDoctor(d)}
                    disabled={deletingId === d.docId}
                    className="px-3 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {deletingId === d.docId ? 'Removing…' : 'Remove'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function DoctorLoginScreen({ onBack, onLoginSuccess, onShowMessage }) {
  const [doctorId, setDoctorId] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    const cleanId = doctorId.trim()
    const cleanPass = password.trim()
    if (!cleanId) {
      onShowMessage?.('Please enter Doctor ID or Username.')
      return
    }
    if (!cleanPass) {
      onShowMessage?.('Please enter Password / PIN.')
      return
    }

    setLoading(true)
    try {
      // Check Firestore 'doctors' or 'doctor' collections (database-only login)
      let docSnap = null

      // Check 'doctors' collection by doc ID
      try {
        const snap = await getDoc(doc(db, 'doctors', cleanId))
        if (snap.exists()) {
          docSnap = snap
        } else if (cleanId.toLowerCase() !== cleanId) {
          const lowerSnap = await getDoc(doc(db, 'doctors', cleanId.toLowerCase()))
          if (lowerSnap.exists()) docSnap = lowerSnap
        }
      } catch (err) {
        if (err?.code === 'permission-denied') throw err
      }

      // Check 'doctor' (singular) collection by doc ID
      if (!docSnap) {
        try {
          const snapSingular = await getDoc(doc(db, 'doctor', cleanId))
          if (snapSingular.exists()) {
            docSnap = snapSingular
          } else if (cleanId.toLowerCase() !== cleanId) {
            const lowerSnap = await getDoc(doc(db, 'doctor', cleanId.toLowerCase()))
            if (lowerSnap.exists()) docSnap = lowerSnap
          }
        } catch (err) {
          if (err?.code === 'permission-denied') throw err
        }
      }

      // Check by 'id' field in case doc ID differs from doctor ID
      if (!docSnap) {
        try {
          for (const colName of ['doctors', 'doctor']) {
            const q = query(collection(db, colName), where('id', '==', cleanId))
            const qSnap = await getDocs(q)
            if (!qSnap.empty) {
              docSnap = qSnap.docs[0]
              break
            }
          }
        } catch (err) {
          if (err?.code === 'permission-denied') throw err
        }
      }

      if (docSnap && docSnap.exists()) {
        const data = docSnap.data()
        // Supports field names: 'pass', 'password', or 'pin'
        const storedPass = String(data.pass ?? data.password ?? data.pin ?? '')
        if (storedPass === cleanPass) {
          onLoginSuccess?.({
            id: String(data.id || docSnap.id),
            name: data.name || `Dr. ${data.id || docSnap.id}`,
            role: data.role || 'doctor',
            specialty: data.specialty || '',
          })
          return
        } else {
          onShowMessage?.('Incorrect password or PIN.')
          return
        }
      }

      onShowMessage?.('Doctor not found. Please check your Doctor ID.')
    } catch (err) {
      const msg = err?.message ?? ''
      if (err?.code === 'permission-denied' || msg.includes('permission')) {
        onShowMessage?.('Firestore permission denied: allow read on doctors collection in Firebase rules.')
        return
      }
      onShowMessage?.(
        msg.includes('client is offline') ? 'Failed to connect to server' : msg || 'Login failed'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex-1 flex items-start justify-center px-12 pt-0 min-h-0">
      <div className="bg-white rounded-xl shadow-lg px-10 py-7 w-full max-w-xl shrink-0">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-['Space_Grotesk'] text-[24px] leading-[30px] text-[#2d3035] font-bold">
            Doctor Login
          </h1>
          <span className="text-xs font-semibold px-2.5 py-1 bg-[#ebddfa] text-[#7e42ba] rounded-full">
            Healthcare Provider
          </span>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="flex items-center gap-3">
            <div className="w-36 shrink-0">
              <label className="inline-block px-2.5 py-1 bg-[#E0F2E0] text-[#1E6F5C] text-xs font-medium rounded-md w-fit">
                Doctor ID / User
              </label>
            </div>
            <input
              type="text"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              placeholder="e.g. dr_sharma"
              autoComplete="username"
              className="flex-1 px-2.5 py-1.5 text-sm bg-white border-2 border-[#7e42ba] rounded-md text-[#2d3035] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
            />
          </div>

          <div className="flex items-center gap-3">
            <div className="w-36 shrink-0">
              <label className="inline-block px-2.5 py-1 bg-[#E0F2E0] text-[#1E6F5C] text-xs font-medium rounded-md w-fit">
                Password / PIN
              </label>
            </div>
            <PasswordInput
              wrapperClassName="flex-1"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              className="px-2.5 py-1.5 text-sm bg-white border-2 border-[#7e42ba] rounded-md text-[#2d3035] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7e42ba]"
            />
          </div>

          <div className="flex gap-6 pt-3">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3.5 px-8 text-sm bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? 'Verifying…' : 'Enter Portal'}
            </button>
            <button
              type="button"
              onClick={onBack}
              disabled={loading}
              className="flex-1 py-3.5 px-8 text-sm bg-[#ebddfa] text-[#2d3035] font-medium rounded-lg hover:bg-[#E0C8FF] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Back
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

const TOAST_DURATION_MS = 2000
const TOAST_FADE_MS = 300

function App() {
  const [screen, setScreen] = useState('welcome')
  const [patientId, setPatientId] = useState(null)
  const [nurseName, setNurseName] = useState(null)
  const [patientProfile, setPatientProfile] = useState(null)
  const [isOfflineGuest, setIsOfflineGuest] = useState(false)
  const [doctorInfo, setDoctorInfo] = useState(null)
  const [toastMessage, setToastMessage] = useState(null)
  const [toastFading, setToastFading] = useState(false)
  const toastTimeoutRef = useRef(null)
  const toastFadeRef = useRef(null)

  async function handleLoginSuccess(pid, nName) {
    try {
      const snap = await getDoc(doc(db, 'patients', pid))
      if (!snap.exists()) return
      const d = snap.data()
      const createdAt =
        d.createdAt && typeof d.createdAt.toDate === 'function'
          ? d.createdAt.toDate()
          : null
      const sessionHistory = Array.isArray(d.sessionHistory) ? d.sessionHistory : []
      setPatientProfile({
        name: d.name ?? '',
        gender: d.gender ?? '',
        height_cm: d.height_cm ?? 0,
        weight_kg: d.weight_kg ?? 0,
        createdAt,
        sessionHistory,
      })
      setPatientId(pid)
      setNurseName(nName ?? '')
      setDoctorInfo(null)
      setScreen('dashboard')
    } catch {
      // rare (e.g. offline after login check); leave screen on login
    }
  }

  async function reloadPatientProfile() {
    if (!patientId) return
    try {
      const snap = await getDoc(doc(db, 'patients', patientId))
      if (!snap.exists()) return
      const d = snap.data()
      const createdAt =
        d.createdAt && typeof d.createdAt.toDate === 'function'
          ? d.createdAt.toDate()
          : null
      const sessionHistory = Array.isArray(d.sessionHistory) ? d.sessionHistory : []
      setPatientProfile((prev) => ({
        name: d.name ?? prev?.name ?? '',
        gender: d.gender ?? prev?.gender ?? '',
        height_cm: d.height_cm ?? prev?.height_cm ?? 0,
        weight_kg: d.weight_kg ?? prev?.weight_kg ?? 0,
        createdAt,
        sessionHistory,
      }))
      showToast('Sessions refreshed')
    } catch {
      showToast('Failed to refresh sessions')
    }
  }

  function handleLogout() {
    // [glucose] Reset server glucose cache on session end
    fetch('http://localhost:5175/api/glucose/clear', { method: 'POST' }).catch(() => {})
    setPatientId(null)
    setNurseName(null)
    setPatientProfile(null)
    setIsOfflineGuest(false)
    setDoctorInfo(null)
    setScreen('welcome')
  }

  function showToast(message) {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current)
    if (toastFadeRef.current) clearTimeout(toastFadeRef.current)
    setToastMessage(message)
    setToastFading(false)
    toastTimeoutRef.current = setTimeout(() => {
      setToastFading(true)
      toastTimeoutRef.current = null
      toastFadeRef.current = setTimeout(() => {
        setToastMessage(null)
        setToastFading(false)
        toastFadeRef.current = null
      }, TOAST_FADE_MS)
    }, TOAST_DURATION_MS)
  }

  const dashboardContainerRef = useRef(null)

  async function handleExitApp() {
    // [glucose] Clear server glucose cache on app exit
    fetch('http://localhost:5175/api/glucose/clear', { method: 'POST' }).catch(() => {})
    try {
      await fetch('http://localhost:5175/app/shutdown', {
        method: 'POST',
      })
      showToast('Shutting down...')
    } catch {
      showToast('Failed to trigger shutdown')
    }
  }

  useEffect(() => {
    setToastMessage(null)
    setToastFading(false)
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current)
      toastTimeoutRef.current = null
    }
    if (toastFadeRef.current) {
      clearTimeout(toastFadeRef.current)
      toastFadeRef.current = null
    }
  }, [screen])

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-200">
      <div ref={dashboardContainerRef} className="w-[1024px] h-[600px] bg-[#dcf7de] flex flex-col overflow-hidden shadow-xl relative">
        {toastMessage && (
          <div
            className={`absolute top-0 left-0 right-0 z-20 flex justify-center px-4 py-2 text-sm font-medium text-amber-800 bg-amber-100 border-b border-amber-200 shadow-sm transition-opacity duration-300 ${
              toastFading ? 'opacity-0' : 'opacity-100'
            }`}
            role="alert"
          >
            {toastMessage}
          </div>
        )}
        {(screen === 'welcome' || screen === 'register' || screen === 'login' || screen === 'doctor-login' || screen === 'admin' || screen === 'guest' || screen === 'sync') && (
          <header className="flex justify-center pt-6 pb-4 shrink-0">
            <img src="/Dark.png" alt="Health Dost" className="w-[293px] h-[122px] object-contain" />
          </header>
        )}

        {screen === 'welcome' && (
          <WelcomeScreen
            onNewPatient={() => setScreen('register')}
            onExistingPatient={() => setScreen('login')}
            onDoctorLogin={() => setScreen('doctor-login')}
            onOfflineGuest={() => setScreen('guest')}
            onSyncOffline={() => setScreen('sync')}
            onAdmin={() => setScreen('admin')}
            onExitApp={handleExitApp}
          />
        )}
        {screen === 'admin' && (
          <AdminScreen
            onBack={() => setScreen('welcome')}
            onShowMessage={showToast}
          />
        )}
        {screen === 'doctor-login' && (
          <DoctorLoginScreen
            onBack={() => setScreen('welcome')}
            onLoginSuccess={(info) => {
              setDoctorInfo(info)
              setScreen('doctor-portal')
            }}
            onShowMessage={showToast}
          />
        )}
        {screen === 'doctor-portal' && (
          <div className="flex-1 min-h-0">
            <DoctorPortal
              doctorInfo={doctorInfo}
              onLogout={() => {
                setDoctorInfo(null)
                setScreen('welcome')
              }}
              onOpenPatientHistory={(pid, pProfile) => {
                setPatientId(pid)
                setPatientProfile(pProfile)
                setScreen('cloud')
              }}
              onShowMessage={showToast}
            />
          </div>
        )}
        {screen === 'register' && (
          <RegisterScreen
            onBack={() => setScreen('welcome')}
            onRegisterSuccess={() => setScreen('login')}
            onShowMessage={showToast}
          />
        )}
        {screen === 'login' && (
          <LoginScreen
            onBack={() => setScreen('welcome')}
            onLoginSuccess={handleLoginSuccess}
            onShowMessage={showToast}
          />
        )}
        {screen === 'guest' && (
          <OfflineGuestScreen
            onBack={() => setScreen('welcome')}
            onShowMessage={showToast}
            onStartGuest={({ patientId: guestId, patientProfile: guestProfile }) => {
              setIsOfflineGuest(true)
              setPatientId(guestId)
              setNurseName('Guest')
              setPatientProfile(guestProfile)
              setScreen('dashboard')
            }}
          />
        )}
        {screen === 'dashboard' && (
          <div className="flex-1 min-h-0">
            <Dashboard
              onLogout={handleLogout}
              onHome={() => setScreen('dashboard')}
              onAppointments={() => {
                if (isOfflineGuest) return
                setScreen('appointments')
              }}
              onCloud={() => {
                if (isOfflineGuest) return
                setScreen('cloud')
              }}
              patientId={patientId}
              nurseName={nurseName}
              patientProfile={patientProfile}
              onUpdatePatientMetrics={({ height_cm, weight_kg }) => {
                setPatientProfile((prev) => (prev ? { ...prev, height_cm, weight_kg } : prev))
              }}
              onShowMessage={showToast}
              dashboardContainerRef={dashboardContainerRef}
              isOfflineGuest={isOfflineGuest}
            />
          </div>
        )}
        {screen === 'cloud' && (
          <div className="flex-1 min-h-0">
            <CloudHistory
              onLogout={handleLogout}
              onHome={() => {
                if (doctorInfo) {
                  setScreen('doctor-portal')
                } else {
                  setScreen('dashboard')
                }
              }}
              onAppointments={() => {
                if (isOfflineGuest) return
                setScreen('appointments')
              }}
              onCloud={() => setScreen('cloud')}
              patientId={patientId}
              nurseName={nurseName}
              patientProfile={patientProfile}
              onUpdatePatientMetrics={({ height_cm, weight_kg }) => {
                setPatientProfile((prev) => (prev ? { ...prev, height_cm, weight_kg } : prev))
              }}
              onShowMessage={showToast}
              onRefreshSessions={reloadPatientProfile}
            />
          </div>
        )}
        {screen === 'appointments' && (
          <div className="flex-1 min-h-0">
            <Appointments
              onLogout={handleLogout}
              onHome={() => {
                if (doctorInfo) {
                  setScreen('doctor-portal')
                } else {
                  setScreen('dashboard')
                }
              }}
              onAppointments={() => {
                if (isOfflineGuest) return
                setScreen('appointments')
              }}
              onCloud={() => {
                if (isOfflineGuest) return
                setScreen('cloud')
              }}
              patientId={patientId}
              patientProfile={patientProfile}
              onShowMessage={showToast}
            />
          </div>
        )}
        {screen === 'sync' && (
          <OfflineSync
            onBack={() => setScreen('welcome')}
            onShowMessage={showToast}
          />
        )}
      </div>
      <VirtualKeyboard />
    </div>
  )
}

export default App
