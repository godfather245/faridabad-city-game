"""The one world frame every place uses. Keep in step with src/engine/geo.js.

Game coordinates are metres: x east, z south, y up, turned -7.3 degrees so the MVN
building is axis-aligned. Origin 77.28232 E, 28.44777 N (MVN Aravali Hills).
Flat-earth scaling is exact to a few centimetres across Faridabad (< 20 km).
"""
import math

LON0, LAT0 = 77.28232, 28.44777
KX, KY = 97878.30129790012, 110574.0      # metres per degree of lon / lat at LAT0
ANGLE = math.radians(-7.3)
_C, _S = math.cos(ANGLE), math.sin(ANGLE)


def to_game(lon, lat):
    x = (lon - LON0) * KX
    z = -(lat - LAT0) * KY
    return (x * _C - z * _S, x * _S + z * _C)


def to_lonlat(gx, gz):
    x = gx * _C + gz * _S
    z = -gx * _S + gz * _C
    return (LON0 + x / KX, LAT0 - z / KY)


def bbox_around(lon, lat, radius_m):
    dlon, dlat = radius_m / KX, radius_m / KY
    return (lon - dlon, lat - dlat, lon + dlon, lat + dlat)


if __name__ == '__main__':
    import sys
    if len(sys.argv) == 3:
        a, b = float(sys.argv[1]), float(sys.argv[2])
        # accept "lat lon" as Google Maps copies it
        lat, lon = (a, b) if a < 40 else (b, a)
        x, z = to_game(lon, lat)
        print(f'game x={x:.1f} z={z:.1f}')
    else:
        print('usage: python3 tools/geo/frame.py <lat> <lon>   (as copied from Google Maps)')
