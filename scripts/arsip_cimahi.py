"""Buat ulang seri Cimahi dari katalog Mendeley v3 dan dua arsip Open-Meteo.
Jalankan python scripts/arsip_cimahi.py /lokasi/03_Data-Event_Banjir-2020-2025.xlsx
Membutuhkan openpyxl. Data cuaca dapat direvisi oleh penyedia.
"""
import csv
import datetime as dt
import json
import sys
from collections import Counter
from pathlib import Path
from urllib.request import urlopen
import openpyxl

BASE = ('https://archive-api.open-meteo.com/v1/archive?latitude=-6.869&longitude=107.556'
        '&start_date=2019-12-01&end_date=2025-12-31&timezone=Asia%2FJakarta')


def fetch(query):
    with urlopen(BASE + query, timeout=90) as response:
        data = json.load(response)
    assert data['utc_offset_seconds'] == 25200
    return data


def build(workbook, rain, soil, target):
    sheet = openpyxl.load_workbook(workbook, read_only=True, data_only=True)['Rawdata']
    counts = Counter(str(row[2])[:10] for row in sheet.values
                     if row[1] == 'Cimahi_City' and row[7] == 1)
    assert len(counts) == 40 and sum(counts.values()) == 79
    assert len(rain['time']) == 2223 and len(soil['time']) == 2223 * 24
    rows = []
    for i, date in enumerate(rain['time']):
        assert date == (dt.date(2019, 12, 1) + dt.timedelta(days=i)).isoformat()
        mm = rain['precipitation_sum'][i]
        hours = slice(24*i, 24*(i+1))
        assert soil['time'][hours] == [f'{date}T{h:02d}:00' for h in range(24)]
        samples = soil['soil_moisture_0_to_7cm'][hours]
        assert mm >= 0 and all(0 <= x <= 1 for x in samples)
        rows.append((date, mm, round(sum(samples)/24, 8), counts[date] if i >= 31 else ''))
    with target.open('w', encoding='utf-8', newline='') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow(('tanggal', 'hujan_mm', 'kelembapan_tanah', 'jumlah_catatan'))
        writer.writerows(rows)


if __name__ == '__main__':
    build(Path(sys.argv[1]), fetch('&daily=precipitation_sum')['daily'],
          fetch('&hourly=soil_moisture_0_to_7cm&models=era5_land')['hourly'],
          Path(__file__).with_name('cimahi.csv'))
