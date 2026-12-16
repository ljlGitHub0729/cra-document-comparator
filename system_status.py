"""Read-only Linux host metrics."""
import os
import threading
import time
from pathlib import Path

_lock=threading.Lock()
_previous=None
_cached=None
_stamp=0

def metrics():
    global _previous,_cached,_stamp
    with _lock:
        now=time.monotonic()
        if _cached is not None and now-_stamp<2:return _cached
        result={'memory':None,'cpuPercent':None,'uptimeSeconds':None,'load1':None,'cpuCount':os.cpu_count()}
        try:
            values={line.split(':')[0]:int(line.split()[1])*1024 for line in Path('/proc/meminfo').read_text().splitlines() if len(line.split())>=2}
            total=values['MemTotal'];available=values['MemAvailable'];used=total-available
            result['memory']={'total':total,'used':used,'percent':round(used/total*100,1)}
        except (OSError,KeyError,ValueError):pass
        try:
            fields=list(map(int,Path('/proc/stat').read_text().splitlines()[0].split()[1:9]))
            total=sum(fields);idle=fields[3]+fields[4]
            if _previous and total>_previous[0]:result['cpuPercent']=round(max(0,min(100,100*(1-(idle-_previous[1])/(total-_previous[0])))),1)
            _previous=(total,idle)
        except (OSError,ValueError,IndexError):pass
        try:result['uptimeSeconds']=int(float(Path('/proc/uptime').read_text().split()[0]))
        except (OSError,ValueError,IndexError):pass
        try:result['load1']=round(os.getloadavg()[0],2)
        except OSError:pass
        _cached=result;_stamp=now
        return result
