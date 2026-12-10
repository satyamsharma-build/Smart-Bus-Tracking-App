import { useEffect, useState } from "react"
import {
  subscribeToBuses,
  subscribeToRoutes,
  subscribeToDrivers,
  subscribeToAssignments,
} from "../services/dataService"
import { subscribeToUsers } from "../services/adminService"

export function useRoutes() {
  const [routes, setRoutes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const unsubscribe = subscribeToRoutes((list, err) => {
      setRoutes(list)
      setError(err)
      setLoading(false)
    })
    return () => unsubscribe()
  }, [])

  return { routes, loading, error }
}

export function useBuses() {
  const [buses, setBuses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const unsubscribe = subscribeToBuses((list, err) => {
      setBuses(list)
      setError(err)
      setLoading(false)
    })
    return () => unsubscribe()
  }, [])

  return { buses, loading, error }
}

export function useDrivers() {
  const [drivers, setDrivers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const unsubscribe = subscribeToDrivers((list, err) => {
      setDrivers(list)
      setError(err)
      setLoading(false)
    })
    return () => unsubscribe()
  }, [])

  return { drivers, loading, error }
}

export function useAssignments() {
  const [assignments, setAssignments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const unsubscribe = subscribeToAssignments((list, err) => {
      setAssignments(list)
      setError(err)
      setLoading(false)
    })
    return () => unsubscribe()
  }, [])

  return { assignments, loading, error }
}

export function useUsers() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const unsubscribe = subscribeToUsers((list, err) => {
      setUsers(list)
      setError(err)
      setLoading(false)
    })
    return () => {
      if (typeof unsubscribe === "function") unsubscribe()
    }
  }, [])

  return { users, loading, error }
}

