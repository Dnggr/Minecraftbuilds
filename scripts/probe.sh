#!/bin/sh
# Generates every build once, four styles groups at a time, and reports anything that could not be placed.
for g in medieval,steampunk,cyberpunk modern,brutalist,japanese gothic,fantasy,nordic desert,classical,tropical; do npx tsx scripts/probe.ts $g & done; wait
